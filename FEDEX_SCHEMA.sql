-- THE FEDEX EXPLOIT DB SCHEMA
-- Run this in Supabase SQL Editor

-- 1. Stations (The Distribution Hubs)
CREATE TABLE stations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    zip_code TEXT NOT NULL,
    coordinator_email TEXT NOT NULL UNIQUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. ISPs (The Payers / Trucking Companies)
CREATE TABLE isps (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    station_id UUID REFERENCES stations(id) ON DELETE CASCADE,
    legal_name TEXT NOT NULL,
    dot_number TEXT UNIQUE NOT NULL,
    stripe_customer_id TEXT,
    stripe_subscription_id TEXT,
    subscription_status TEXT DEFAULT 'inactive', -- active, inactive, past_due
    power_units INT DEFAULT 0,
    physical_address TEXT,
    driver_fitness_score INT,
    has_virtual_office_risk BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Drivers (The Liabilities)
CREATE TABLE drivers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    isp_id UUID REFERENCES isps(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    cdl_number TEXT,
    medical_card_expiration DATE,
    med_card_file_path TEXT, -- Path in Supabase Storage
    is_compliant BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_isps_station ON isps(station_id);
CREATE INDEX idx_drivers_isp ON drivers(isp_id);

-- Storage bucket for PDFs
-- (Must be created manually in Supabase Dashboard or via API: bucket named 'med-cards')
