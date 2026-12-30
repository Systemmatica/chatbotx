-- Fork-only. Move the fork's palette tokens into upstream's "#RRGGBB" column.
-- Hex values mirror LABEL_COLOR_HEX in src/partials/label-color.ts.
UPDATE "Tag" SET "color" = CASE "forkColor"
	WHEN 'gray' THEN '#8C8C8C'
	WHEN 'brown' THEN '#A0622D'
	WHEN 'orange' THEN '#FA8C16'
	WHEN 'yellow' THEN '#FFC53D'
	WHEN 'green' THEN '#1CAE67'
	WHEN 'blue' THEN '#1890FF'
	WHEN 'purple' THEN '#9254DE'
	WHEN 'pink' THEN '#EB2F96'
	WHEN 'red' THEN '#F5222D'
END
WHERE "forkColor" IS NOT NULL AND "color" IS NULL;--> statement-breakpoint
ALTER TABLE "Tag" DROP COLUMN "forkColor";--> statement-breakpoint
DROP TYPE "labelColor";
