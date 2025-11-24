-- Create staff_members table
CREATE TABLE IF NOT EXISTS staff_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text,
  email text UNIQUE NOT NULL
);

-- Insert instructor/staff emails
INSERT INTO staff_members (email) VALUES
('abel.b@keplercollege.ac.rw'),
('aurore.u@keplercollege.ac.rw'),
('celestin.n@keplercollege.ac.rw'),
('christian.s@keplercollege.ac.rw'),
('claire.d@keplercollege.ac.rw'),
('clementina.o@keplercollege.ac.rw'),
('dieudonne.u@keplercollege.ac.rw'),
('damascene.n@keplercollege.ac.rw'),
('emelyne.u@keplercollege.ac.rw'),
('patrick.n@keplercollege.ac.rw'),
('sagesse.u@keplercollege.ac.rw'),
('sam.b@keplercollege.ac.rw'),
('elisa.h@keplercollege.ac.rw'),
('ernestine.n@keplercollege.ac.rw'),
('genevieve.u@keplercollege.ac.rw'),
('gilbert.m@keplercollege.ac.rw'),
('irene.u@keplercollege.ac.rw'),
('jane.i@keplercollege.ac.rw'),
('jean.bosco.s@keplercollege.ac.rw'),
('jean.claude.s@keplercollege.ac.rw'),
('jean.d.amour.n@keplercollege.ac.rw'),
('jean.de.dieu.h@keplercollege.ac.rw'),
('jean.de.dieu@keplercollege.ac.rw'),
('jean.paul.m@keplercollege.ac.rw'),
('judith.a@keplercollege.ac.rw'),
('justin.r@keplercollege.ac.rw'),
('louise.i@keplercollege.ac.rw'),
('mable.m@keplercollege.ac.rw'),
('marcellina.k@keplercollege.ac.rw'),
('mercellina.k@keplercollege.ac.rw'),
('moses.m@keplercollege.ac.rw'),
('pascal.u@keplercollege.ac.rw'),
('pierre.clemen.c@keplercollege.ac.rw'),
('silas.m@keplercollege.ac.rw'),
('sylvain.n@keplercollege.ac.rw'),
('vedaste.k@keplercollege.ac.rw'),
('vedaste.n@keplercollege.ac.rw'),
('vedaste.nyandwi@keplercollege.ac.rw'),
('claudeuwingabire21@gmail.com')
('yvette.a@keplercollege.ac.rw')
ON CONFLICT (email) DO NOTHING;

-- Create admin_request table
CREATE TABLE IF NOT EXISTS admin_request (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  user_email text NOT NULL,
  created_at timestamptz DEFAULT now()
);

-- Create Admin table
CREATE TABLE IF NOT EXISTS admin_users (
  id uuid PRIMARY KEY,
  user_id uuid UNIQUE,
  email text UNIQUE,
  created_at timestamptz DEFAULT now()
);
