CREATE TABLE `day_total` (
	`fuel` text NOT NULL,
	`day` text NOT NULL,
	`wh` integer NOT NULL,
	`real` integer NOT NULL,
	`low_wh` integer,
	PRIMARY KEY(`fuel`, `day`)
);
--> statement-breakpoint
INSERT INTO `day_total` (`fuel`, `day`, `wh`, `real`, `low_wh`)
SELECT `fuel`, `day`, sum(`wh`), sum(`wh` > 0), min(nullif(`wh`, 0))
FROM `reading`
GROUP BY `fuel`, `day`;
