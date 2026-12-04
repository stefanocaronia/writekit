import type { Issue, TimelineEntry } from "../../data/index.ts";
import { Card, CardTitle } from "../../components/index.ts";
import { formatNumber } from "../../format/index.ts";
import { useTranslator } from "../../i18n/index.ts";
import { chartPoints, outOfStepCount } from "./events.ts";

// Fewer linked events than this say nothing about the order.
const FEWEST_POINTS = 3;

/** Chronology against chapter order: one dot per event that names a chapter. */
export function OrderChart({ events, issues }: { events: TimelineEntry[]; issues: Issue[] })
{
    const { translate } = useTranslator();
    const points = chartPoints(events, issues);

    return (
        <Card>
            <CardTitle icon="statistics">{translate("timeline.chart.title")}</CardTitle>
            {points.length < FEWEST_POINTS
                ? <p class="card__quiet">{translate("timeline.chart.tooFew")}</p>
                : <Plot events={events} issues={issues} />}
        </Card>
    );
}

function Plot({ events, issues }: { events: TimelineEntry[]; issues: Issue[] })
{
    const { translate, language } = useTranslator();
    const points = chartPoints(events, issues);
    const chapters = points.map((point) => point.chapter);
    const first = points[0];
    const last = points[points.length - 1];
    const description = translate("timeline.chart.description", { events: points.length, outOfStep: outOfStepCount(events) });

    return (
        <>
            <div class="order-chart" role="img" aria-label={description}>
                <span aria-hidden="true" class="order-chart__caption order-chart__caption--chapter">{translate("timeline.chart.chapterAxis")}</span>
                <span aria-hidden="true" class="order-chart__tick order-chart__tick--top">{formatNumber(Math.max(...chapters), language)}</span>
                <span aria-hidden="true" class="order-chart__tick order-chart__tick--bottom">{formatNumber(Math.min(...chapters), language)}</span>
                <span aria-hidden="true" class="order-chart__plot">
                    <span class="order-chart__area">
                        {points.map((point) => (
                            <span
                                key={point.position}
                                class={`order-chart__dot${point.warning ? " order-chart__dot--warning" : ""}`}
                                style={{ insetInlineStart: `${point.x}%`, insetBlockEnd: `${point.y}%` }}
                            />
                        ))}
                    </span>
                </span>
                <span aria-hidden="true" class="order-chart__tick order-chart__tick--start">{formatNumber(first.position, language)}</span>
                <span aria-hidden="true" class="order-chart__tick order-chart__tick--end">{formatNumber(last.position, language)}</span>
                <span aria-hidden="true" class="order-chart__caption order-chart__caption--time">{translate("timeline.chart.timeAxis")}</span>
            </div>
            <p class="order-chart__explanation">{translate("timeline.chart.explanation")}</p>
        </>
    );
}
