
-- =========================================
-- FILE 03: TRANSACTION MANAGEMENT
-- =========================================

-- TEST 1: COMMIT

BEGIN;

UPDATE auction_teams
SET remaining_purse = remaining_purse - 5
WHERE auction_team_id = 1
AND remaining_purse >= 5;

-- Check updated purse
SELECT * FROM auction_teams
WHERE auction_team_id = 1;

COMMIT;


-- TEST 2: ROLLBACK

BEGIN;

UPDATE auction_teams
SET remaining_purse = remaining_purse - 10
WHERE auction_team_id = 1;

-- Check temporary updated value
SELECT * FROM auction_teams
WHERE auction_team_id = 1;

-- Cancel the changes
ROLLBACK;

-- Original value is restored
SELECT * FROM auction_teams
WHERE auction_team_id = 1;


-- TEST 3: SAVEPOINT

BEGIN;

UPDATE auction_teams
SET remaining_purse = remaining_purse - 5
WHERE auction_team_id = 1;

SAVEPOINT purse_checkpoint;

UPDATE auction_teams
SET remaining_purse = remaining_purse - 10
WHERE auction_team_id = 1;

-- Undo only the second update
ROLLBACK TO SAVEPOINT purse_checkpoint;

-- First update remains
SELECT * FROM auction_teams
WHERE auction_team_id = 1;

-- Cancel the complete demonstration
ROLLBACK;

-- Verify original purse
SELECT * FROM auction_teams
WHERE auction_team_id = 1;
