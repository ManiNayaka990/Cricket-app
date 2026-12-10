
-- =========================================
-- FILE 05: TRIGGERS
-- TRIGGER 1: BID AUDIT
-- =========================================

CREATE OR REPLACE FUNCTION log_new_bid()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN

    INSERT INTO audit_logs (
        user_id,
        action_type,
        table_name,
        record_id,
        action_details
    )
    VALUES (
        NEW.bidder_user_id,
        'BID_PLACED',
        'bids',
        NEW.bid_id,
        jsonb_build_object(
            'auction_id', NEW.auction_id,
            'player_id', NEW.auction_player_id,
            'team_id', NEW.team_id,
            'bid_amount', NEW.bid_amount
        )
    );

    RETURN NEW;

END;
$$;

CREATE TRIGGER trg_bid_audit
AFTER INSERT ON bids
FOR EACH ROW
EXECUTE FUNCTION log_new_bid();
