CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255),
  google_id VARCHAR(255) UNIQUE,
  role VARCHAR(20) NOT NULL,
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  verification_token_hash TEXT,
  verification_expires_at TIMESTAMPTZ,
  reset_token_hash TEXT,
  reset_expires_at TIMESTAMPTZ,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_users_verification_token_hash
  ON users (verification_token_hash);

CREATE INDEX idx_users_reset_token_hash
  ON users (reset_token_hash);

CREATE TABLE businesses (
  id SERIAL PRIMARY KEY,
  owner_id INTEGER NOT NULL REFERENCES users(id),
  name VARCHAR(150) NOT NULL,
  description TEXT,
  category VARCHAR(30) NOT NULL DEFAULT 'other'
    CHECK (category IN ('home', 'professional', 'creative', 'health', 'education', 'events', 'other')),
  city VARCHAR(100),
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE services (
  id SERIAL PRIMARY KEY,
  business_id INTEGER NOT NULL REFERENCES businesses(id),
  name VARCHAR(150) NOT NULL,
  description TEXT,
  duration_minutes INTEGER NOT NULL,
  price NUMERIC(10, 2) NOT NULL,
  price_unit VARCHAR(20) NOT NULL DEFAULT 'session'
    CHECK (price_unit IN ('hour', 'project', 'session', 'visit')),
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
    image_url VARCHAR(500),
  image_public_id VARCHAR(255),
  status VARCHAR(20) NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'draft', 'inactive')),
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE availability (
  id SERIAL PRIMARY KEY,
  business_id INTEGER NOT NULL REFERENCES businesses(id),
  day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  UNIQUE (business_id, day_of_week)
);

CREATE TABLE bookings (
  id SERIAL PRIMARY KEY,
  customer_id INTEGER NOT NULL REFERENCES users(id),
  business_id INTEGER NOT NULL REFERENCES businesses(id),
  service_id INTEGER NOT NULL REFERENCES services(id),
  start_time TIMESTAMP NOT NULL,
  end_time TIMESTAMP NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'confirmed',
  cancellation_reason VARCHAR(500),
  price NUMERIC(10, 2) NOT NULL,
  price_unit VARCHAR(20) NOT NULL
    CHECK (price_unit IN ('hour', 'project', 'session', 'visit')),
  created_at TIMESTAMP DEFAULT NOW(),
  CHECK (end_time > start_time),
  CONSTRAINT no_overlapping_bookings
    EXCLUDE USING gist (
      business_id WITH =,
      tsrange(start_time, end_time) WITH &&
    ) WHERE (status <> 'cancelled')
);

CREATE TABLE reviews (
  id SERIAL PRIMARY KEY,
  booking_id INTEGER NOT NULL UNIQUE REFERENCES bookings(id),
  customer_id INTEGER NOT NULL REFERENCES users(id),
  service_id INTEGER NOT NULL REFERENCES services(id),
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_reviews_service_id ON reviews (service_id);