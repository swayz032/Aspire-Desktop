import React, { useId, useState } from "react";
import type { BoardPoint, IntelligenceModel } from "./financeIntelligenceModel";
export const boardMoney = (n: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(n);
const short = (n: number, unit: string) =>
  `${unit === "money" ? "$" : ""}${Math.abs(n) >= 1000 ? `${(n / 1000).toFixed(Math.abs(n) % 1000 ? 1 : 0)}k` : Math.round(n)}`;
import { financeStoryPalette, financeChartShade } from "./financeStoryTheme";
export function FinanceBoardChart({ model }: { model: IntelligenceModel }) {
  const palette = financeStoryPalette(model.id);
  const [range, setRange] = useState(12),
    [selected, setSelected] = useState<number | null>(null),
    [visible, setVisible] = useState([true, true, true]);
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const data = model.points.slice(-range),
    index = Math.min(selected ?? data.length - 1, Math.max(data.length - 1, 0)),
    point = data[index];
  const series = data.some((p) => p.third !== undefined)
    ? 3
    : data.some((p) => p.secondary !== undefined)
      ? 2
      : 1;
  const max =
      Math.max(
        1,
        ...data.flatMap((p) => [p.value, p.secondary ?? 0, p.third ?? 0]),
      ) * 1.18,
    min = Math.min(
      0,
      ...data.flatMap((p) => [p.value, p.secondary ?? 0, p.third ?? 0]),
    );
  const plot = { x: 58, y: 22, w: 590, h: 228 },
    y = (value: number) =>
      plot.y + plot.h - ((value - min) / (max - min)) * plot.h;
  const value = (p: BoardPoint, s: number) =>
    s === 0 ? p.value : s === 1 ? (p.secondary ?? 0) : (p.third ?? 0);
  const x = (i: number) =>
    plot.x + ((i + 0.5) / Math.max(data.length, 1)) * plot.w;
  const bars = model.chartKind === "bars" || model.chartKind === "coverage";
  const display = point
    ? model.unit === "money"
      ? boardMoney(point.value)
      : String(point.value)
    : "\u2014";
  const select = (i: number) => setSelected(i);
  return (
    <section
      className="finance-board-card finance-board-chart"
      aria-label={model.chartTitle}
      data-chart-kind={model.chartKind}
    >
      <header className="finance-chart-card-header">
        <div>
          <h3>{model.chartTitle}</h3>
          <p>{model.chartLabel}</p>
        </div>
        {model.preview && model.points.length >= 12 && (
          <div className="finance-range-pills" aria-label="Chart period">
            {[6, 12].map((n) => (
              <button
                key={n}
                aria-pressed={range === n}
                onClick={() => {
                  setRange(n);
                  setSelected(null);
                }}
              >
                {n}M
              </button>
            ))}
          </div>
        )}
      </header>
      <div className="finance-chart-headline">
        <strong>{display}</strong>
        <span>{point?.label || "Awaiting source"}</span>
        {model.preview && (
          <small>
            Sample {model.chartKind === "scenarios" ? "scenario" : "figures"}
          </small>
        )}
      </div>
      {!data.length ? (
        <div
          className="finance-board-chart-placeholder"
          role="img"
          aria-label="Financial chart placeholder"
        >
          <div>
            {[38, 62, 48, 73, 58, 82, 67, 90, 76, 92, 80, 96].map(
              (height, i) => (
                <i key={i} style={{ height: `${height}%` }} />
              ),
            )}
          </div>
          <span>Connect a source to see this chart</span>
        </div>
      ) : (
        <div className="finance-board-chart-viewport">
          <svg
            className="finance-board-chart-svg"
            viewBox="0 0 680 305"
            role="img"
            aria-label={`${model.chartTitle}. ${model.preview ? "Sample figures." : "Source-backed figures."} Use the points to inspect amounts.`}
          >
            <defs>
              <linearGradient id={`fill-${id}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={palette[0]} stopOpacity=".24" />
                <stop offset="100%" stopColor={palette[0]} stopOpacity="0" />
              </linearGradient>
              <linearGradient id={`bar-${id}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={palette[1]} />
                <stop offset="100%" stopColor={palette[0]} />
              </linearGradient>
              <pattern
                id={`hatch-${id}`}
                width="6"
                height="6"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(38)"
              >
                <line
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="6"
                  stroke="#ffffff12"
                  strokeWidth="1.5"
                />
              </pattern>
            </defs>
            {[0, 1, 2, 3].map((t) => {
              const amount = min + ((max - min) * t) / 3,
                py = y(amount);
              return (
                <g key={t}>
                  <line
                    x1={plot.x}
                    x2={plot.x + plot.w}
                    y1={py}
                    y2={py}
                    stroke="#ffffff17"
                    strokeDasharray="3 5"
                  />
                  <text
                    x={plot.x - 10}
                    y={py + 4}
                    textAnchor="end"
                    fill="#e1e4ec"
                    fontSize="13"
                  >
                    {short(amount, model.unit)}
                  </text>
                </g>
              );
            })}
            {bars ? (
              data.map((p, i) => {
                const group = plot.w / data.length,
                  bw = Math.min(34, (group * 0.65) / series);
                return (
                  <g
                    key={`${p.label}-${i}`}
                    role="button"
                    tabIndex={0}
                    aria-label={`${p.label}: ${model.unit === "money" ? boardMoney(p.value) : p.value}`}
                    onClick={() => select(i)}
                    onMouseEnter={() => select(i)}
                    onFocus={() => select(i)}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                        e.preventDefault();
                        select(
                          (i + (e.key === "ArrowRight" ? 1 : data.length - 1)) %
                            data.length,
                        );
                      }
                    }}
                  >
                    {Array.from(
                      { length: series },
                      (_, s) =>
                        visible[s] && (
                          <g key={s}>
                            <rect
                              x={x(i) + (s - series / 2) * bw}
                              y={plot.y + 2}
                              width={Math.max(bw - 4, 7)}
                              height={plot.h - 2}
                              rx="8"
                              fill={`url(#hatch-${id})`}
                              stroke="#ffffff16"
                            />
                            <rect
                              x={x(i) + (s - series / 2) * bw}
                              y={Math.min(y(value(p, s)), y(0))}
                              width={Math.max(bw - 4, 7)}
                              height={Math.max(
                                Math.abs(y(0) - y(value(p, s))),
                                2,
                              )}
                              rx="7"
                              fill={palette[s]}
                              opacity={1}
                            />
                            <path
                              d={`M${x(i) + (s - series / 2) * bw + Math.max(bw - 4, 7)},${Math.min(y(value(p, s)), y(0)) + 6} l4,-4 v${Math.max(Math.abs(y(0) - y(value(p, s))) - 4, 1)} l-4,4 Z`}
                              fill={financeChartShade(palette[s], 0.72)}
                            />
                            <path
                              d={`M${x(i) + (s - series / 2) * bw + 3},${Math.min(y(value(p, s)), y(0)) + 3} l4,-4 h${Math.max(bw - 12, 2)} l-4,4 Z`}
                              fill={financeChartShade(palette[s], 1.12)}
                            />
                            <path
                              d={`M${x(i) + (s - series / 2) * bw + 5} ${Math.min(y(value(p, s)), y(0)) + 5}h${Math.max(bw - 14, 0)}`}
                              stroke="#ffffffaa"
                              strokeWidth="2"
                              strokeLinecap="round"
                            />
                          </g>
                        ),
                    )}
                    <rect
                      x={x(i) - group * 0.45}
                      y={plot.y}
                      width={group * 0.9}
                      height={plot.h}
                      fill="transparent"
                    />
                  </g>
                );
              })
            ) : (
              <>
                {series === 1 && visible[0] && (
                  <path
                    d={`M${x(0)},${y(0)} L${data.map((p, i) => `${x(i)},${y(p.value)}`).join(" L")} L${x(data.length - 1)},${y(0)} Z`}
                    fill={`url(#fill-${id})`}
                  />
                )}
                {Array.from(
                  { length: series },
                  (_, s) =>
                    visible[s] && (
                      <polyline
                        key={s}
                        points={data
                          .map((p, i) => `${x(i)},${y(value(p, s))}`)
                          .join(" ")}
                        fill="none"
                        stroke={palette[s]}
                        strokeWidth={s === 0 ? 3 : 2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    ),
                )}
                <line
                  x1={x(index)}
                  x2={x(index)}
                  y1={plot.y}
                  y2={plot.y + plot.h}
                  stroke="#ffffff35"
                  strokeDasharray="4 5"
                />
                {data.map((p, i) => (
                  <g
                    key={`${p.label}-${i}`}
                    role="button"
                    tabIndex={0}
                    aria-label={`${p.label}: ${model.unit === "money" ? boardMoney(p.value) : p.value}`}
                    onClick={() => select(i)}
                    onMouseEnter={() => select(i)}
                    onFocus={() => select(i)}
                  >
                    <rect
                      x={x(i) - plot.w / data.length / 2}
                      y={plot.y}
                      width={plot.w / data.length}
                      height={plot.h}
                      fill="transparent"
                    />
                    <circle
                      cx={x(i)}
                      cy={y(p.value)}
                      r={index === i ? 5 : 2.5}
                      fill={palette[0]}
                      stroke="#111319"
                      strokeWidth="2"
                    />
                  </g>
                ))}
              </>
            )}
            {data.map(
              (p, i) =>
                (data.length <= 7 || i % 2 === 0 || i === data.length - 1) && (
                  <text
                    key={`${p.label}-${i}`}
                    x={x(i)}
                    y="282"
                    textAnchor="middle"
                    fill="#e7e9ef"
                    fontSize="13"
                  >
                    {p.label}
                  </text>
                ),
            )}
          </svg>
        </div>
      )}
      <div className="finance-chart-legend">
        {model.legend.map((label, s) => (
          <button
            key={label}
            aria-pressed={visible[s]}
            onClick={() =>
              setVisible((values) => values.map((v, i) => (i === s ? !v : v)))
            }
          >
            <i style={{ background: palette[s] }} />
            {label}
          </button>
        ))}
        {!model.points.length && (
          <span>Figures appear after a source is available.</span>
        )}
      </div>
      {model.chartKind === "timeline" && data.length > 0 && (
        <div
          className="finance-board-day-tabs"
          aria-label="Inspect a financial day"
        >
          {data.map((p, i) => (
            <button
              key={`${p.label}-${i}`}
              aria-pressed={index === i}
              onClick={() => select(i)}
            >
              {p.label}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
export function FinanceBoardBreakdown({ model }: { model: IntelligenceModel }) {
  const palette = financeStoryPalette(model.id);
  const slices = model.slices.map((slice, i) => ({ ...slice, color: palette[i % palette.length] }));
  const [active, setActive] = useState<number | null>(null);
  const total = model.slices.reduce((sum, s) => sum + s.value, 0),
    index = active !== null && active < slices.length ? active : null;
  const count = ["books-ready", "pay-team", "taxes"].includes(model.id),
    value = index === null ? total : slices[index].value;
  const label =
    index === null
      ? model.id === "cushion"
        ? "Reserve target"
        : count
          ? "Items shown"
          : "Shown total"
      : slices[index].label;
  let offset = 0;
  const art = count
    ? "records"
    : model.id === "week-ahead"
      ? "calendar"
      : "accounts";
  return (
    <section
      className="finance-board-card finance-board-breakdown"
      aria-label={model.breakdownTitle}
    >
      <header className="finance-chart-card-header">
        <h3>{model.breakdownTitle}</h3>
        <img
          src={`/finance-metrics/${art}-256.webp`}
          width={64}
          height={50}
          alt=""
          decoding="async"
        />
      </header>
      {total > 0 ? (
        <>
          <div className="finance-board-donut">
            <svg
              viewBox="0 0 220 220"
              role="img"
              aria-label={`${model.breakdownTitle}. ${model.preview ? "Sample figures." : "Verified categories."}`}
            >
              <circle
                cx="110"
                cy="110"
                r="77"
                fill="none"
                stroke="#ffffff0b"
                strokeWidth="18"
              />
              <circle
                cx="110"
                cy="117"
                r="77"
                fill="none"
                stroke="#202630"
                strokeWidth="20"
              />
              <circle
                cx="110"
                cy="116"
                r="77"
                fill="none"
                stroke={palette[0]}
                strokeOpacity=".18"
                strokeWidth="18"
              />
              {slices.map((slice, i) => {
                const length = (slice.value / total) * 483.8,
                  previous = offset;
                offset += length;
                return (
                  <circle
                    key={slice.label}
                    cx="110"
                    cy="110"
                    r="77"
                    fill="none"
                    stroke={slice.color}
                    strokeWidth={index === i ? 23 : 18}
                    strokeDasharray={`${Math.max(length - 6, 0)} 483.8`}
                    strokeDashoffset={-previous}
                    transform="rotate(-90 110 110)"
                  />
                );
              })}
              <text
                x="110"
                y="107"
                fill="#fff"
                fontSize="26"
                textAnchor="middle"
              >
                {count ? value : boardMoney(value)}
              </text>
              <text
                x="110"
                y="133"
                fill="#e0e5ef"
                fontSize="13"
                textAnchor="middle"
              >
                {label.length > 19 ? "Selected category" : label}
              </text>
            </svg>
          </div>
          <div className="finance-donut-legend">
            {slices.map((slice, i) => (
              <button
                key={slice.label}
                aria-pressed={index === i}
                onClick={() => setActive(index === i ? null : i)}
              >
                <i style={{ background: slice.color }} />
                <span>{slice.label}</span>
                <strong>{count ? slice.value : boardMoney(slice.value)}</strong>
              </button>
            ))}
          </div>
        </>
      ) : (
        <div className="finance-board-empty-breakdown">
          <div aria-hidden="true" />
          <p>Category details will appear here.</p>
        </div>
      )}
    </section>
  );
}
