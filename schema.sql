-- WARNING: this deletes and recreates all tables. Run it only on a new or local database.
DROP TABLE IF EXISTS bookmarked_guides, safety_guides, delay_reports, saved_routes, routes, users CASCADE;

CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role VARCHAR(10) NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  home_area VARCHAR(100),
  work_or_campus_area VARCHAR(100),
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE routes (
  id SERIAL PRIMARY KEY,
  origin VARCHAR(100) NOT NULL,
  destination VARCHAR(100) NOT NULL,
  mode VARCHAR(20) NOT NULL CHECK (mode IN ('Tro-tro', 'Shared Taxi', 'Bus')),
  fare NUMERIC(8,2) NOT NULL,
  travel_time_mins INTEGER NOT NULL,
  peak_note TEXT,
  status VARCHAR(10) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved')),
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE saved_routes (
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  route_id INTEGER REFERENCES routes(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, route_id)
);

CREATE TABLE delay_reports (
  id SERIAL PRIMARY KEY,
  route_id INTEGER NOT NULL REFERENCES routes(id) ON DELETE CASCADE,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  delay_type VARCHAR(20) NOT NULL CHECK (delay_type IN ('Traffic', 'Queue', 'Delay')),
  note TEXT,
  flagged BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE safety_guides (
  id SERIAL PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  category VARCHAR(50) NOT NULL,
  content TEXT NOT NULL,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE bookmarked_guides (
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  guide_id INTEGER REFERENCES safety_guides(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, guide_id)
);