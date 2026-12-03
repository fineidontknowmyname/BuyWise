DROP INDEX pricing.price_observations_product_date_unique;
CREATE UNIQUE INDEX price_observations_identity_unique ON pricing.price_observations
    (product_id, observed_on, retailer, currency, price_paise);
