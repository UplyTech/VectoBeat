-- Security review S10: VectoBeat shares no data with partners and no code
-- reads the flag any more. Reset old opt-ins; the column stays with its
-- default false so the schema does not change.
UPDATE `user_privacy` SET `data_sharing` = false WHERE `data_sharing` = true;
