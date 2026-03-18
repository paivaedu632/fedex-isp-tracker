CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE public.stations (
    id UUID DEFAULT extensions.uuid_generate_v4() PRIMARY KEY,
    name TEXT,
    zip_code TEXT,
    coordinator_email TEXT UNIQUE,
    created_at TIMESTAMPTZ DEFAULT now(),
    hunt_status TEXT DEFAULT 'idle',
    forensic_checks_count INTEGER DEFAULT 0,
    forensic_checks_limit INTEGER DEFAULT 10,
    stripe_customer_id TEXT,
    stripe_subscription_id TEXT,
    subscription_status TEXT DEFAULT 'inactive'
);

CREATE TABLE public.isps (
    id UUID DEFAULT extensions.uuid_generate_v4() PRIMARY KEY,
    station_id UUID REFERENCES public.stations(id),
    legal_name TEXT,
    dot_number TEXT UNIQUE,
    stripe_customer_id TEXT,
    stripe_subscription_id TEXT,
    subscription_status TEXT DEFAULT 'inactive',
    power_units INTEGER DEFAULT 0,
    physical_address TEXT,
    driver_fitness_score INTEGER,
    has_virtual_office_risk BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    owner_email TEXT,
    phone TEXT,
    mcs150_date TEXT,
    trust_score INTEGER DEFAULT 100,
    risk_level TEXT DEFAULT 'LOW',
    risk_color TEXT DEFAULT '#22C55E',
    recommendation TEXT DEFAULT 'APPROVE',
    forensic_summary TEXT,
    forensic_flags JSONB DEFAULT '[]'::jsonb
);

CREATE TABLE public.drivers (
    id UUID DEFAULT extensions.uuid_generate_v4() PRIMARY KEY,
    isp_id UUID REFERENCES public.isps(id),
    name TEXT,
    cdl_number TEXT,
    medical_card_expiration DATE,
    med_card_file_path TEXT,
    is_compliant BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT now()
);
