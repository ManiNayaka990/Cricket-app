
-- =========================================
-- FILE 04: STORED FUNCTIONS
-- FUNCTION 1: PLACE BID
-- =========================================

CREATE OR REPLACE FUNCTION place_bid(
    p_auction_player_id BIGINT,
    p_auction_team_id BIGINT,
    p_bidder_user_id BIGINT,
    p_bid_amount NUMERIC
)
RETURNS BIGINT
LANGUAGE plpgsql
AS $$
DECLARE
    v_auction_id BIGINT;
    v_team_id BIGINT;
    v_base_price NUMERIC;
    v_current_bid NUMERIC;
    v_status VARCHAR(20);
    v_remaining_purse NUMERIC;
    v_new_bid_id BIGINT;
BEGIN

    -- Lock the auction player
    SELECT auction_id, base_price, current_bid, auction_status
    INTO v_auction_id, v_base_price, v_current_bid, v_status
    FROM auction_players
    WHERE auction_player_id = p_auction_player_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Auction player not found';
    END IF;

    -- Check auction status
    IF NOT EXISTS (
        SELECT 1
        FROM auctions
        WHERE auction_id = v_auction_id
        AND auction_status = 'LIVE'
    ) THEN
        RAISE EXCEPTION 'Auction is not live';
    END IF;

    IF v_status <> 'LIVE' THEN
        RAISE EXCEPTION 'Player is not available for bidding';
    END IF;

    -- Get team details
    SELECT team_id, remaining_purse
    INTO v_team_id, v_remaining_purse
    FROM auction_teams
    WHERE auction_team_id = p_auction_team_id
    AND auction_id = v_auction_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Invalid auction team';
    END IF;

    -- Verify bidder authorization
    IF NOT EXISTS (
        SELECT 1
        FROM user_team_access
        WHERE user_id = p_bidder_user_id
        AND team_id = v_team_id
    ) THEN
        RAISE EXCEPTION 'Bidder is not authorized for this team';
    END IF;

    -- Validate bid amount
    IF p_bid_amount <= COALESCE(v_current_bid, v_base_price) THEN
        RAISE EXCEPTION 'Bid must exceed current bid or base price';
    END IF;

    -- Validate purse
    IF p_bid_amount > v_remaining_purse THEN
        RAISE EXCEPTION 'Insufficient team purse';
    END IF;

    -- Insert bid
    INSERT INTO bids (
        auction_id,
        auction_player_id,
        auction_team_id,
        team_id,
        bidder_user_id,
        bid_amount
    )
    VALUES (
        v_auction_id,
        p_auction_player_id,
        p_auction_team_id,
        v_team_id,
        p_bidder_user_id,
        p_bid_amount
    )
    RETURNING bid_id INTO v_new_bid_id;

    -- Update current highest bid
    UPDATE auction_players
    SET current_bid = p_bid_amount,
        current_bid_team_id = p_auction_team_id
    WHERE auction_player_id = p_auction_player_id;

    RETURN v_new_bid_id;

END;
$$;


-- =========================================
-- FUNCTION 2: CLOSE PLAYER AUCTION
-- =========================================

CREATE OR REPLACE FUNCTION close_player_auction(
    p_auction_player_id BIGINT
)
RETURNS TEXT
LANGUAGE plpgsql
AS $$
DECLARE
    v_auction_id BIGINT;
    v_status VARCHAR(20);

    v_bid_id BIGINT;
    v_auction_team_id BIGINT;
    v_team_id BIGINT;
    v_final_price NUMERIC;

    v_remaining_purse NUMERIC;
BEGIN

    -- Lock player auction record
    SELECT auction_id, auction_status
    INTO v_auction_id, v_status
    FROM auction_players
    WHERE auction_player_id = p_auction_player_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Auction player not found';
    END IF;

    IF v_status <> 'LIVE' THEN
        RAISE EXCEPTION 'Player auction is not live';
    END IF;

    -- Find highest bid
    SELECT bid_id, auction_team_id, team_id, bid_amount
    INTO v_bid_id, v_auction_team_id, v_team_id, v_final_price
    FROM bids
    WHERE auction_player_id = p_auction_player_id
    ORDER BY bid_amount DESC, bid_time ASC, bid_id ASC
    LIMIT 1;

    -- No bids received
    IF NOT FOUND THEN

        UPDATE auction_players
        SET auction_status = 'UNSOLD'
        WHERE auction_player_id = p_auction_player_id;

        RETURN 'Player marked as UNSOLD';

    END IF;

    -- Lock winning team purse
    SELECT remaining_purse
    INTO v_remaining_purse
    FROM auction_teams
    WHERE auction_team_id = v_auction_team_id
    AND auction_id = v_auction_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Winning team not found';
    END IF;

    -- Check available purse
    IF v_remaining_purse < v_final_price THEN

        UPDATE auction_players
        SET auction_status = 'UNSOLD'
        WHERE auction_player_id = p_auction_player_id;

        RETURN 'Player marked UNSOLD due to insufficient purse';

    END IF;

    -- Deduct winning amount
    UPDATE auction_teams
    SET remaining_purse = remaining_purse - v_final_price
    WHERE auction_team_id = v_auction_team_id;

    -- Mark player sold
    UPDATE auction_players
    SET auction_status = 'SOLD'
    WHERE auction_player_id = p_auction_player_id;

    -- Record purchase
    INSERT INTO player_purchases (
        auction_player_id,
        auction_team_id,
        auction_id,
        team_id,
        final_price
    )
    VALUES (
        p_auction_player_id,
        v_auction_team_id,
        v_auction_id,
        v_team_id,
        v_final_price
    );

    RETURN 'Player successfully purchased';

END;
$$;

CREATE OR REPLACE FUNCTION close_player_auction(
    p_auction_player_id BIGINT
)
RETURNS TEXT
LANGUAGE plpgsql
AS $$
DECLARE
    v_auction_id BIGINT;
    v_status VARCHAR(20);

    v_bid_id BIGINT;
    v_auction_team_id BIGINT;
    v_team_id BIGINT;
    v_bid_amount NUMERIC;

    v_remaining_purse NUMERIC;
BEGIN

    -- 1. Lock and check the auction player
    SELECT auction_id, auction_status
    INTO v_auction_id, v_status
    FROM auction_players
    WHERE auction_player_id = p_auction_player_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Auction player not found';
    END IF;

    IF v_status <> 'LIVE' THEN
        RAISE EXCEPTION 'Auction player is not LIVE';
    END IF;


    -- 2. Find the highest bid and its team
    SELECT
        b.bid_id,
        b.auction_team_id,
        at.team_id,
        b.bid_amount
    INTO
        v_bid_id,
        v_auction_team_id,
        v_team_id,
        v_bid_amount
    FROM bids b
    JOIN auction_teams at
        ON b.auction_team_id = at.auction_team_id
       AND b.auction_id = at.auction_id
    WHERE b.auction_player_id = p_auction_player_id
    ORDER BY
        b.bid_amount DESC,
        b.bid_time ASC,
        b.bid_id ASC
    LIMIT 1;


    -- 3. If there are no bids, mark player UNSOLD
    IF NOT FOUND THEN

        UPDATE auction_players
        SET auction_status = 'UNSOLD'
        WHERE auction_player_id = p_auction_player_id;

        RETURN 'Player marked as UNSOLD. No bids received.';
    END IF;


    -- 4. Lock the winning team's purse
    SELECT remaining_purse
    INTO v_remaining_purse
    FROM auction_teams
    WHERE auction_team_id = v_auction_team_id
      AND auction_id = v_auction_id
    FOR UPDATE;


    -- 5. Check whether the team can afford the player
    IF v_remaining_purse < v_bid_amount THEN

        UPDATE auction_players
        SET auction_status = 'UNSOLD'
        WHERE auction_player_id = p_auction_player_id;

        RETURN 'Player marked as UNSOLD. Insufficient team purse.';
    END IF;


    -- 6. Deduct the winning bid from the team's purse
    UPDATE auction_teams
    SET remaining_purse = remaining_purse - v_bid_amount
    WHERE auction_team_id = v_auction_team_id;


    -- 7. Mark the player as SOLD
    UPDATE auction_players
    SET
        auction_status = 'SOLD',
        current_bid = v_bid_amount,
        current_bid_team_id = v_auction_team_id
    WHERE auction_player_id = p_auction_player_id;


    -- 8. Insert purchase record
    INSERT INTO player_purchases (
        auction_player_id,
        auction_team_id,
        auction_id,
        team_id,
        final_price
    )
    VALUES (
        p_auction_player_id,
        v_auction_team_id,
        v_auction_id,
        v_team_id,
        v_bid_amount
    );


    RETURN 'Player SOLD successfully! Winning team ID: '
           || v_team_id
           || ', Final price: '
           || v_bid_amount;

END;
$$;
