package app

import (
	"context"
	"encoding/json"
	"io"
	"log/slog"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"
	"uuid"

	"github.com/jackc/pgx/v5/pgxpool"
	"selfemi/internal/modules/finance"
	"selfemi/internal/modules/goals"
	"selfemi/internal/platform/identity"
)

func TestMonthlyReadIsolation(t *testing.T) {
	dsn := os.Getenv("BUYWISE_EXPENSE_TEST_DSN")
	if dsn == "" {
		t.Skip("requires an isolated migrated database")
	}
	pool, err := pgxpool.New(context.Background(), dsn)
	if err != nil {
		t.Fatal(err)
	}
	defer pool.Close()
	var unsafe bool
	if err := pool.QueryRow(context.Background(), `SELECT rolsuper OR rolbypassrls FROM pg_roles WHERE rolname=current_user`).Scan(&unsafe); err != nil || unsafe {
		t.Fatalf("restricted fixture required: %v", err)
	}
	app := NewHandler(Dependencies{DB: pool, Identity: identity.New(pool), GoalsRepo: goals.NewStore(pool), FinanceRepo: finance.NewStore(pool), Logger: slog.New(slog.NewTextHandler(io.Discard, nil)), Now: func() time.Time { return time.Date(2028, 2, 29, 12, 0, 0, 0, time.UTC) }})
	call := func(method, path, token string, input any, want int) []byte {
		t.Helper()
		body, _ := json.Marshal(input)
		req := httptest.NewRequest(method, path, strings.NewReader(string(body)))
		if token != "" {
			req.Header.Set("Authorization", "Bearer "+token)
		}
		if method == "POST" && path == "/transactions" {
			req.Header.Set("Idempotency-Key", uuid.New().String())
		}
		response := httptest.NewRecorder()
		app.ServeHTTP(response, req)
		if response.Code != want {
			t.Fatalf("%s %s: %d want %d: %s", method, path, response.Code, want, response.Body.String())
		}
		return response.Body.Bytes()
	}
	field := func(body []byte, name string) string {
		t.Helper()
		var data map[string]any
		if err := json.Unmarshal(body, &data); err != nil {
			t.Fatal(err)
		}
		return data[name].(string)
	}
	register := func() string {
		return field(call("POST", "/auth/register", "", map[string]any{"email": uuid.New().String() + "@example.test", "password": "monthly-read-test-password"}, 200), "token")
	}
	owner, other := register(), register()
	account := field(call("POST", "/accounts", owner, map[string]any{"name": "Monthly test", "openingBalancePaise": 1000000}, 201), "id")
	category := field(call("POST", "/categories", owner, map[string]any{"name": "Monthly expense", "kind": "expense", "committed": false}, 201), "id")
	var voidID string
	for _, date := range []string{"2028-01-31", "2028-02-01", "2028-02-29", "2028-03-01", "2028-02-02"} {
		result := call("POST", "/transactions", owner, map[string]any{"accountId": account, "categoryId": category, "kind": "expense", "amountPaise": 101, "occurredOn": date, "note": "Monthly fixture"}, 201)
		if date == "2028-02-02" {
			voidID = field(result, "id")
		}
	}
	call("POST", "/transactions/"+voidID+"/void", owner, map[string]any{"reason": "Fixture correction"}, 200)
	var month []map[string]any
	if err := json.Unmarshal(call("GET", "/accounts/"+account+"/transactions?month=2028-02", owner, nil, 200), &month); err != nil {
		t.Fatal(err)
	}
	if len(month) != 3 || month[0]["occurredOn"] != "2028-02-29" || month[2]["occurredOn"] != "2028-02-01" {
		t.Fatalf("month records: %+v", month)
	}
	if month[1]["voided"] != true {
		t.Fatal("month filter changed void representation")
	}
	var all []map[string]any
	_ = json.Unmarshal(call("GET", "/accounts/"+account+"/transactions", owner, nil, 200), &all)
	if len(all) != 5 {
		t.Fatalf("unfiltered records = %d", len(all))
	}
	call("GET", "/accounts/"+account+"/transactions?month=2028-02", other, nil, 404)
	call("GET", "/accounts/"+account+"/transactions?month=2028-02", "", nil, 401)
	call("GET", "/accounts/"+account+"/transactions?month=2028-13", owner, nil, 400)
}
