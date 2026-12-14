
-- =========================================
-- CRICKETVERSE DATABASE
-- FILE 01: CREATE TABLES
-- =========================================

-- 1. COUNTRIES
CREATE TABLE countries (
    country_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    country_name VARCHAR(100) NOT NULL UNIQUE,
    country_code CHAR(3) NOT NULL UNIQUE
);

-- 2. CRICKET FORMATS
CREATE TABLE cricket_formats (
    format_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    format_name VARCHAR(20) NOT NULL UNIQUE,
    CHECK (format_name IN ('TEST', 'ODI', 'T20'))
);

-- 3. VENUES
CREATE TABLE venues (
    venue_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    venue_name VARCHAR(150) NOT NULL,
    city VARCHAR(100) NOT NULL,
    country_id BIGINT NOT NULL REFERENCES countries(country_id),
    capacity INTEGER CHECK (capacity >= 0)
);

-- 4. PLAYERS
CREATE TABLE players (
    player_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    full_name VARCHAR(150) NOT NULL,
    date_of_birth DATE,
    country_id BIGINT NOT NULL REFERENCES countries(country_id),
    playing_role VARCHAR(30) NOT NULL,
    batting_style VARCHAR(30),
    bowling_style VARCHAR(100),
    is_active BOOLEAN DEFAULT TRUE,

    CHECK (playing_role IN (
        'BATTER', 'BOWLER',
        'ALL_ROUNDER', 'WICKETKEEPER'
    ))
);

-- 5. TEAMS
CREATE TABLE teams (
    team_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    team_name VARCHAR(150) NOT NULL UNIQUE,
    team_type VARCHAR(20) NOT NULL,
    country_id BIGINT REFERENCES countries(country_id),
    home_venue_id BIGINT REFERENCES venues(venue_id),

    CHECK (team_type IN (
        'INTERNATIONAL',
        'DOMESTIC',
        'FRANCHISE'
    ))
);

-- 6. PLAYER TEAM HISTORY
CREATE TABLE player_team_history (
    history_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    player_id BIGINT NOT NULL REFERENCES players(player_id),
    team_id BIGINT NOT NULL REFERENCES teams(team_id),
    start_date DATE NOT NULL,
    end_date DATE,

    CHECK (end_date IS NULL OR end_date >= start_date)
);

-- 7. TOURNAMENTS
CREATE TABLE tournaments (
    tournament_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    tournament_name VARCHAR(150) NOT NULL,
    tournament_type VARCHAR(30) NOT NULL,
    organizer VARCHAR(150),

    CHECK (tournament_type IN (
        'INTERNATIONAL',
        'DOMESTIC',
        'FRANCHISE'
    ))
);

-- 8. TOURNAMENT SEASONS
CREATE TABLE tournament_seasons (
    season_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    tournament_id BIGINT NOT NULL REFERENCES tournaments(tournament_id),
    season_name VARCHAR(50) NOT NULL,
    start_date DATE,
    end_date DATE,

    UNIQUE (tournament_id, season_name),

    CHECK (
        start_date IS NULL OR end_date IS NULL
        OR end_date >= start_date
    )
);

-- 9. MATCHES
CREATE TABLE matches (
    match_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    season_id BIGINT REFERENCES tournament_seasons(season_id),
    format_id BIGINT NOT NULL REFERENCES cricket_formats(format_id),
    venue_id BIGINT REFERENCES venues(venue_id),
    match_date TIMESTAMPTZ NOT NULL,
    match_status VARCHAR(20) DEFAULT 'SCHEDULED',
    result_description TEXT,

    CHECK (match_status IN (
        'SCHEDULED', 'LIVE',
        'COMPLETED', 'ABANDONED', 'NO_RESULT'
    ))
);

-- 10. MATCH TEAMS
CREATE TABLE match_teams (
    match_id BIGINT NOT NULL REFERENCES matches(match_id),
    team_id BIGINT NOT NULL REFERENCES teams(team_id),
    is_home_team BOOLEAN DEFAULT FALSE,

    PRIMARY KEY (match_id, team_id)
);

-- 11. INNINGS
CREATE TABLE innings (
    innings_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    match_id BIGINT NOT NULL,
    innings_number SMALLINT NOT NULL,
    batting_team_id BIGINT NOT NULL,
    bowling_team_id BIGINT NOT NULL,

    total_runs INTEGER DEFAULT 0,
    wickets SMALLINT DEFAULT 0,
    legal_balls INTEGER DEFAULT 0,
    extras INTEGER DEFAULT 0,

    FOREIGN KEY (match_id, batting_team_id)
        REFERENCES match_teams(match_id, team_id),

    FOREIGN KEY (match_id, bowling_team_id)
        REFERENCES match_teams(match_id, team_id),

    UNIQUE (match_id, innings_number),

    CHECK (batting_team_id <> bowling_team_id),
    CHECK (total_runs >= 0),
    CHECK (wickets BETWEEN 0 AND 10),
    CHECK (legal_balls >= 0),
    CHECK (extras >= 0)
);

-- 12. BATTING PERFORMANCES
CREATE TABLE batting_performances (
    batting_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    innings_id BIGINT NOT NULL REFERENCES innings(innings_id),
    player_id BIGINT NOT NULL REFERENCES players(player_id),

    runs INTEGER DEFAULT 0,
    balls_faced INTEGER DEFAULT 0,
    fours INTEGER DEFAULT 0,
    sixes INTEGER DEFAULT 0,

    dismissal_type VARCHAR(30),
    is_not_out BOOLEAN DEFAULT FALSE,

    UNIQUE (innings_id, player_id),

    CHECK (runs >= 0 AND balls_faced >= 0),
    CHECK (fours >= 0 AND sixes >= 0)
);

-- 13. BOWLING PERFORMANCES
CREATE TABLE bowling_performances (
    bowling_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    innings_id BIGINT NOT NULL REFERENCES innings(innings_id),
    player_id BIGINT NOT NULL REFERENCES players(player_id),

    legal_balls INTEGER DEFAULT 0,
    maidens INTEGER DEFAULT 0,
    runs_conceded INTEGER DEFAULT 0,
    wickets INTEGER DEFAULT 0,
    wides INTEGER DEFAULT 0,
    no_balls INTEGER DEFAULT 0,

    UNIQUE (innings_id, player_id),

    CHECK (
        legal_balls >= 0 AND maidens >= 0
        AND runs_conceded >= 0 AND wickets >= 0
        AND wides >= 0 AND no_balls >= 0
    )
);

-- 14. USERS
CREATE TABLE users (
    user_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    email VARCHAR(150) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,

    role VARCHAR(20) NOT NULL DEFAULT 'VIEWER',
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,

    CHECK (role IN ('ADMIN', 'BIDDER', 'VIEWER'))
);

-- 15. USER TEAM ACCESS
CREATE TABLE user_team_access (
    access_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(user_id),
    team_id BIGINT NOT NULL REFERENCES teams(team_id),

    access_role VARCHAR(20) NOT NULL DEFAULT 'BIDDER',

    UNIQUE (user_id, team_id),

    -- Enables composite authorization foreign key
    UNIQUE (user_id, team_id),

    CHECK (access_role IN ('OWNER', 'BIDDER'))
);

-- 16. AUCTIONS
CREATE TABLE auctions (
    auction_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    auction_name VARCHAR(150) NOT NULL,
    auction_status VARCHAR(20) NOT NULL DEFAULT 'DRAFT',

    start_time TIMESTAMPTZ,
    end_time TIMESTAMPTZ,

    created_by BIGINT NOT NULL REFERENCES users(user_id),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,

    CHECK (auction_status IN (
        'DRAFT', 'SCHEDULED',
        'LIVE', 'COMPLETED', 'CANCELLED'
    ))
);

-- 17. AUCTION TEAMS
CREATE TABLE auction_teams (
    auction_team_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    auction_id BIGINT NOT NULL REFERENCES auctions(auction_id),
    team_id BIGINT NOT NULL REFERENCES teams(team_id),

    initial_purse NUMERIC(12,2) NOT NULL,
    remaining_purse NUMERIC(12,2) NOT NULL,

    UNIQUE (auction_id, team_id),
    UNIQUE (auction_team_id, auction_id, team_id),

    CHECK (initial_purse >= 0),
    CHECK (remaining_purse >= 0),
    CHECK (remaining_purse <= initial_purse)
);

-- 18. AUCTION PLAYERS
CREATE TABLE auction_players (
    auction_player_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    auction_id BIGINT NOT NULL REFERENCES auctions(auction_id),
    player_id BIGINT NOT NULL REFERENCES players(player_id),

    base_price NUMERIC(12,2) NOT NULL,
    current_bid NUMERIC(12,2),
    current_bid_team_id BIGINT REFERENCES auction_teams(auction_team_id),

    auction_status VARCHAR(20) NOT NULL DEFAULT 'UPCOMING',

    UNIQUE (auction_id, player_id),
    UNIQUE (auction_player_id, auction_id),

    CHECK (base_price > 0),
    CHECK (current_bid IS NULL OR current_bid >= base_price),

    CHECK (auction_status IN (
        'UPCOMING', 'LIVE',
        'SOLD', 'UNSOLD', 'WITHDRAWN'
    ))
);

-- 19. BIDS
CREATE TABLE bids (
    bid_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    auction_id BIGINT NOT NULL,
    auction_player_id BIGINT NOT NULL,
    auction_team_id BIGINT NOT NULL,
    team_id BIGINT NOT NULL,
    bidder_user_id BIGINT NOT NULL,

    bid_amount NUMERIC(12,2) NOT NULL,
    bid_time TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (auction_player_id, auction_id)
        REFERENCES auction_players(auction_player_id, auction_id),

    FOREIGN KEY (auction_team_id, auction_id, team_id)
        REFERENCES auction_teams(auction_team_id, auction_id, team_id),

    FOREIGN KEY (bidder_user_id, team_id)
        REFERENCES user_team_access(user_id, team_id),

    CHECK (bid_amount > 0)
);

-- 20. PLAYER PURCHASES
CREATE TABLE player_purchases (
    purchase_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    auction_player_id BIGINT NOT NULL UNIQUE,
    auction_team_id BIGINT NOT NULL,
    auction_id BIGINT NOT NULL,
    team_id BIGINT NOT NULL,

    final_price NUMERIC(12,2) NOT NULL,
    purchase_time TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (auction_player_id, auction_id)
        REFERENCES auction_players(auction_player_id, auction_id),

    FOREIGN KEY (auction_team_id, auction_id, team_id)
        REFERENCES auction_teams(auction_team_id, auction_id, team_id),

    CHECK (final_price > 0)
);

-- 21. AUDIT LOGS
CREATE TABLE audit_logs (
    log_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT REFERENCES users(user_id),

    action_type VARCHAR(100) NOT NULL,
    table_name VARCHAR(100) NOT NULL,
    record_id BIGINT,

    action_details JSONB,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- END OF TABLE CREATION

-- 1. Community polls
CREATE TABLE bidding_polls (
    poll_id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    poll_name VARCHAR(150) NOT NULL,
    description TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE'
        CHECK (status IN ('ACTIVE', 'CLOSED')),
    created_by BIGINT NOT NULL REFERENCES users(user_id),
    start_time TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    end_time TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (end_time > start_time),
    CHECK (end_time <= start_time + INTERVAL '7 days')
);

-- 2. Teams participating in each poll
CREATE TABLE poll_teams (
    poll_team_id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    poll_id BIGINT NOT NULL
        REFERENCES bidding_polls(poll_id) ON DELETE CASCADE,
    team_id BIGINT NOT NULL REFERENCES teams(team_id),
    UNIQUE (poll_id, team_id)
);

-- 3. Players available for each poll team
CREATE TABLE poll_players (
    poll_player_id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    poll_team_id BIGINT NOT NULL
        REFERENCES poll_teams(poll_team_id) ON DELETE CASCADE,
    player_id BIGINT NOT NULL REFERENCES players(player_id),
    base_price NUMERIC(12,2) NOT NULL DEFAULT 0
        CHECK (base_price >= 0),
    UNIQUE (poll_team_id, player_id)
);

-- 4. Complete bidding history
CREATE TABLE poll_bids (
    bid_id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    poll_player_id BIGINT NOT NULL
        REFERENCES poll_players(poll_player_id) ON DELETE CASCADE,
    bidder_user_id BIGINT NOT NULL REFERENCES users(user_id),
    bid_amount NUMERIC(12,2) NOT NULL CHECK (bid_amount > 0),
    bid_time TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

