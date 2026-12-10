
-- =========================================
-- FILE 02: INSERT SAMPLE DATA
-- =========================================

-- COUNTRIES
INSERT INTO countries (country_name, country_code)
VALUES
('India', 'IND'),
('Australia', 'AUS'),
('England', 'ENG');

-- CRICKET FORMATS
INSERT INTO cricket_formats (format_name)
VALUES ('TEST'), ('ODI'), ('T20');

-- VENUES
INSERT INTO venues (venue_name, city, country_id, capacity)
VALUES
('M. Chinnaswamy Stadium', 'Bengaluru', 1, 40000),
('Wankhede Stadium', 'Mumbai', 1, 33000),
('Melbourne Cricket Ground', 'Melbourne', 2, 100000);

-- TEAMS
INSERT INTO teams (team_name, team_type, country_id)
VALUES
('India', 'INTERNATIONAL', 1),
('Australia', 'INTERNATIONAL', 2),
('England', 'INTERNATIONAL', 3),
('Chennai Super Kings', 'FRANCHISE', 1),
('Mumbai Indians', 'FRANCHISE', 1),
('Royal Challengers Bengaluru', 'FRANCHISE', 1),
('Kolkata Knight Riders', 'FRANCHISE', 1);

-- PLAYERS
INSERT INTO players
(full_name, date_of_birth, country_id, playing_role,
 batting_style, bowling_style)
VALUES
('Virat Kohli', '1988-11-05', 1, 'BATTER',
 'RIGHT_HAND', NULL),

('Rohit Sharma', '1987-04-30', 1, 'BATTER',
 'RIGHT_HAND', 'RIGHT_ARM_OFFBREAK'),

('Jasprit Bumrah', '1993-12-06', 1, 'BOWLER',
 'RIGHT_HAND', 'RIGHT_ARM_FAST'),

('Pat Cummins', '1993-05-08', 2, 'ALL_ROUNDER',
 'RIGHT_HAND', 'RIGHT_ARM_FAST'),

('Jos Buttler', '1990-09-08', 3, 'WICKETKEEPER',
 'RIGHT_HAND', NULL);

-- TOURNAMENTS
INSERT INTO tournaments
(tournament_name, tournament_type, organizer)
VALUES
('Indian Premier League', 'FRANCHISE', 'BCCI'),
('ICC Cricket World Cup', 'INTERNATIONAL', 'ICC');

-- TOURNAMENT SEASONS
INSERT INTO tournament_seasons
(tournament_id, season_name, start_date, end_date)
VALUES
(1, 'CricketVerse IPL 2026', '2026-04-01', '2026-05-31');

-- VENUE HOME GROUND UPDATE
UPDATE teams
SET home_venue_id = 1
WHERE team_name = 'Royal Challengers Bengaluru';

UPDATE teams
SET home_venue_id = 2
WHERE team_name = 'Mumbai Indians';

-- PLAYER TEAM HISTORY
INSERT INTO player_team_history
(player_id, team_id, start_date)
VALUES
(1, 6, '2008-04-01'),
(2, 5, '2011-04-01'),
(3, 5, '2013-04-01'),
(4, 2, '2011-01-01'),
(5, 3, '2009-01-01');

-- USERS
-- Demo hashes only. Replace with bcrypt hashes in the real app.
INSERT INTO users (username, email, password_hash, role)
VALUES
('admin', 'admin@cricketverse.com', 'DEMO_HASH_ADMIN', 'ADMIN'),
('csk_owner', 'csk@cricketverse.com', 'DEMO_HASH_CSK', 'BIDDER'),
('mi_owner', 'mi@cricketverse.com', 'DEMO_HASH_MI', 'BIDDER'),
('rcb_owner', 'rcb@cricketverse.com', 'DEMO_HASH_RCB', 'BIDDER'),
('kkr_owner', 'kkr@cricketverse.com', 'DEMO_HASH_KKR', 'BIDDER');

-- USER TEAM ACCESS
INSERT INTO user_team_access
(user_id, team_id, access_role)
VALUES
(2, 4, 'OWNER'),
(3, 5, 'OWNER'),
(4, 6, 'OWNER'),
(5, 7, 'OWNER');

-- AUCTION
INSERT INTO auctions
(auction_name, auction_status, start_time, created_by)
VALUES
('CricketVerse IPL 2026 Auction',
 'LIVE', CURRENT_TIMESTAMP, 1);

-- AUCTION TEAMS
INSERT INTO auction_teams
(auction_id, team_id, initial_purse, remaining_purse)
VALUES
(1, 4, 120, 120),
(1, 5, 120, 120),
(1, 6, 120, 120),
(1, 7, 120, 120);

-- AUCTION PLAYERS
INSERT INTO auction_players
(auction_id, player_id, base_price, auction_status)
VALUES
(1, 1, 2, 'LIVE'),
(1, 2, 2, 'UPCOMING'),
(1, 3, 2, 'UPCOMING'),
(1, 4, 2, 'UPCOMING'),
(1, 5, 2, 'UPCOMING');

-- END OF SAMPLE DATA
