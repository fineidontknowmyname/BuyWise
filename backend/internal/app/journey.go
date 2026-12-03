package app

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"time"
	"uuid"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"selfemi/internal/modules/goals"
	"selfemi/internal/platform/database"
	"selfemi/internal/platform/httpjson"
)

type journey struct {
	pool   *pgxpool.Pool
	domain http.Handler
	logger *slog.Logger
	goals  *goals.Store
}

type journeyGoal struct {
	IdempotencyKey   string          `json:"idempotencyKey"`
	Name             string          `json:"name"`
	TargetPricePaise int64           `json:"targetPricePaise"`
	TargetDate       *string         `json:"targetDate"`
	Priority         string          `json:"priority"`
	ProductID        string          `json:"productId"`
	Product          *journeyProduct `json:"product"`
	MonthlyPaise     int64           `json:"monthlyPaise"`
	FirstSavingOn    string          `json:"firstSavingOn"`
	SavingsPaise     int64           `json:"savingsPaise"`
	AccountID        string          `json:"accountId"`
}

type journeyProduct struct {
	Name     string `json:"name"`
	Brand    string `json:"brand"`
	ImageURL string `json:"imageUrl"`
	Variant  string `json:"variant"`
	Notes    string `json:"notes"`
	Offer    *struct {
		ListingURL       string `json:"listingUrl"`
		Variant          string `json:"variant"`
		VariantConfirmed bool   `json:"variantConfirmed"`
	} `json:"offer"`
}

type journeySavings struct {
	IdempotencyKey string `json:"idempotencyKey"`
	Source         string `json:"source"`
	AccountID      string `json:"accountId"`
	AmountPaise    int64  `json:"amountPaise"`
	Kind           string `json:"kind"`
}

type journeyResponse struct {
	status int
	header http.Header
	bytes.Buffer
}

func (w *journeyResponse) Header() http.Header    { return w.header }
func (w *journeyResponse) WriteHeader(status int) { w.status = status }

func (j journey) command(r *http.Request, method, path string, body any) *journeyResponse {
	raw, err := json.Marshal(body)
	if err != nil {
		panic(err)
	}
	request, err := http.NewRequestWithContext(r.Context(), method, "http://buywise.internal"+path, bytes.NewReader(raw))
	if err != nil {
		panic(err)
	}
	request.Header.Set("Content-Type", "application/json")
	response := &journeyResponse{status: 200, header: make(http.Header)}
	j.domain.ServeHTTP(response, request)
	return response
}

func relayJourney(w http.ResponseWriter, response *journeyResponse) bool {
	if response.status < 400 {
		return true
	}
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(response.status)
	_, _ = w.Write(response.Bytes())
	return false
}

func (j journey) fail(w http.ResponseWriter, err error) {
	j.logger.Error("purchase journey failed", "error", err)
	httpjson.WriteError(w, 500, "journey_failed", "Could not save. Nothing was changed; try again.")
}

func (j journey) begin(w http.ResponseWriter, r *http.Request, operation, key string, input any) (string, bool) {
	parsed, err := uuid.Parse(key)
	if err != nil {
		httpjson.WriteError(w, 400, "invalid_request_key", "Reload this form before saving.")
		return "", false
	}
	if err := database.LockPlanning(r.Context(), j.pool); err != nil {
		j.fail(w, err)
		return "", false
	}
	raw, _ := json.Marshal(input)
	digest := sha256.Sum256(raw)
	hash := hex.EncodeToString(digest[:])
	var savedHash string
	var response json.RawMessage
	err = database.Scoped(r.Context(), j.pool).QueryRow(r.Context(), `SELECT request_hash, response FROM workflow.operations WHERE operation=$1 AND request_key=$2::uuid`, operation, parsed.String()).Scan(&savedHash, &response)
	if errors.Is(err, pgx.ErrNoRows) {
		return hash, true
	}
	if err != nil {
		j.fail(w, err)
		return "", false
	}
	if savedHash != hash {
		httpjson.WriteError(w, 409, "request_changed", "This action was already saved with different values. Reload to see it.")
	} else {
		httpjson.Write(w, 200, response)
	}
	return "", false
}

func (j journey) finish(w http.ResponseWriter, r *http.Request, operation, key, hash string, response json.RawMessage, status int) {
	_, err := database.Scoped(r.Context(), j.pool).Exec(r.Context(), `INSERT INTO workflow.operations(operation, request_key, request_hash, response) VALUES ($1,$2::uuid,$3,$4::jsonb)`, operation, key, hash, response)
	if err != nil {
		j.fail(w, err)
		return
	}
	httpjson.Write(w, status, response)
}

func (j journey) create(w http.ResponseWriter, r *http.Request) {
	var input journeyGoal
	if httpjson.Decode(w, r, &input) != nil || input.TargetPricePaise < 0 || input.TargetPricePaise > 1000000000000 || input.MonthlyPaise < 0 || input.SavingsPaise < 0 || input.MonthlyPaise > 1000000000000 || input.SavingsPaise > input.TargetPricePaise || (input.Product != nil && input.ProductID != "") || (input.TargetPricePaise == 0 && input.MonthlyPaise > 0) {
		httpjson.WriteError(w, 400, "invalid_goal", "Check your purchase and saving amounts.")
		return
	}
	if input.TargetDate != nil && *input.TargetDate != "" {
		if _, err := time.Parse(time.DateOnly, *input.TargetDate); err != nil {
			httpjson.WriteError(w, 400, "invalid_date", "Choose a valid purchase date.")
			return
		}
	}
	hash, proceed := j.begin(w, r, "create_goal", input.IdempotencyKey, input)
	if !proceed {
		return
	}
	productID := input.ProductID
	if input.Product != nil {
		response := j.command(r, "POST", "/products/tracked", input.Product)
		if !relayJourney(w, response) {
			return
		}
		var product struct {
			ID string `json:"id"`
		}
		if err := json.Unmarshal(response.Bytes(), &product); err != nil {
			j.fail(w, err)
			return
		}
		productID = product.ID
	} else if productID != "" {
		parsed, err := uuid.Parse(productID)
		if err != nil {
			httpjson.WriteError(w, 400, "invalid_product", "Choose a saved product.")
			return
		}
		productID = parsed.String()
		if !relayJourney(w, j.command(r, "GET", "/products/"+productID, nil)) {
			return
		}
	}
	var linkedProduct *string
	if productID != "" {
		linkedProduct = &productID
	}
	response := j.command(r, "POST", "/goals", map[string]any{"name": input.Name, "targetPricePaise": input.TargetPricePaise, "targetDate": input.TargetDate, "priority": input.Priority, "productId": linkedProduct, "status": "active"})
	if !relayJourney(w, response) {
		return
	}
	var goal struct {
		ID string `json:"id"`
	}
	if err := json.Unmarshal(response.Bytes(), &goal); err != nil {
		j.fail(w, err)
		return
	}
	if input.MonthlyPaise > 0 {
		if !relayJourney(w, j.command(r, "PUT", "/goals/"+goal.ID+"/plan", map[string]any{"revision": 0, "mode": "simple", "frequency": "monthly", "approvedPaise": input.MonthlyPaise, "firstSavingOn": input.FirstSavingOn})) {
			return
		}
	}
	if input.SavingsPaise > 0 {
		if !relayJourney(w, j.command(r, "POST", "/goals/"+goal.ID+"/contributions", map[string]any{"accountId": input.AccountID, "amountPaise": input.SavingsPaise, "kind": "topup", "idempotencyKey": input.IdempotencyKey})) {
			return
		}
	}
	j.finish(w, r, "create_goal", input.IdempotencyKey, hash, response.Bytes(), 201)
}

func (j journey) addSavings(w http.ResponseWriter, r *http.Request) {
	goalID, err := uuid.Parse(r.PathValue("id"))
	var input journeySavings
	if err != nil || httpjson.Decode(w, r, &input) != nil || input.AmountPaise < 1 || input.AmountPaise > 1000000000000 || (input.Source != "existing" && input.Source != "new") {
		httpjson.WriteError(w, 400, "invalid_savings", "Choose where the savings come from and enter a positive amount.")
		return
	}
	operation := "add_savings:" + goalID.String()
	hash, proceed := j.begin(w, r, operation, input.IdempotencyKey, input)
	if !proceed {
		return
	}
	used, err := j.goals.FundingRequestRecorded(r.Context(), input.IdempotencyKey)
	if err != nil {
		j.fail(w, err)
		return
	}
	if used {
		httpjson.WriteError(w, 409, "request_changed", "This saving was already recorded through another action. Reload to see it.")
		return
	}
	accountID := input.AccountID
	if input.Source == "new" {
		response := j.command(r, "GET", "/money-plan", nil)
		if !relayJourney(w, response) {
			return
		}
		var money struct {
			Revision int   `json:"revision"`
			Total    int64 `json:"totalSavingsPaise"`
			Source   *struct {
				Mode      string `json:"mode"`
				AccountID string `json:"accountId"`
			} `json:"savingsSource"`
		}
		if err := json.Unmarshal(response.Bytes(), &money); err != nil {
			j.fail(w, err)
			return
		}
		if money.Source == nil || money.Source.Mode != "reported" {
			httpjson.WriteError(w, 409, "savings_source_changed", "Record the money in your savings account first, then assign it here.")
			return
		}
		accountID = money.Source.AccountID
		if !relayJourney(w, j.command(r, "PUT", "/savings", map[string]any{"revision": money.Revision, "mode": "reported", "amountPaise": money.Total + input.AmountPaise, "confirmed": true})) {
			return
		}
	}
	if !relayJourney(w, j.command(r, "POST", "/goals/"+goalID.String()+"/contributions", map[string]any{"accountId": accountID, "amountPaise": input.AmountPaise, "kind": input.Kind, "idempotencyKey": input.IdempotencyKey})) {
		return
	}
	j.finish(w, r, operation, input.IdempotencyKey, hash, json.RawMessage(`{"saved":true}`), 200)
}
