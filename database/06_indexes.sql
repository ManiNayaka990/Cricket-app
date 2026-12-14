
-- =========================================
-- FILE 06: DATABASE INDEXES
-- =========================================

-- Player searches
CREATE INDEX idx_players_name
ON players(full_name);

CREATE INDEX idx_players_country
ON players(country_id);

-- Team searches
CREATE INDEX idx_teams_name
ON teams(team_name);

-- Match searches
CREATE INDEX idx_matches_date
ON matches(match_date);

CREATE INDEX idx_matches_season
ON matches(season_id);

-- Player statistics
CREATE INDEX idx_batting_player
ON batting_performances(player_id);

CREATE INDEX idx_bowling_player
ON bowling_performances(player_id);

-- Auction searches
CREATE INDEX idx_auction_status
ON auctions(auction_status);

CREATE INDEX idx_auction_players_status
ON auction_players(auction_id, auction_status);

-- Bid history
CREATE INDEX idx_bids_player_time
ON bids(auction_player_id, bid_time DESC);

CREATE INDEX idx_bids_team
ON bids(auction_team_id);

-- Purchase history
CREATE INDEX idx_purchases_team
ON player_purchases(auction_team_id);

-- Audit history
CREATE INDEX idx_audit_created
ON audit_logs(created_at DESC);
-- Indexes for common queries
CREATE INDEX idx_poll_teams_poll
    ON poll_teams(poll_id);

CREATE INDEX idx_poll_players_team
    ON poll_players(poll_team_id);

CREATE INDEX idx_poll_bids_player
    ON poll_bids(poll_player_id);

CREATE INDEX idx_poll_bids_user
    ON poll_bids(bidder_user_id);

CREATE INDEX idx_poll_bids_time
    ON poll_bids(bid_time);
