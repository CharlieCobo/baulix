import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  STANDARD_DICE,
  compactFormula,
  parseFormula,
  roll,
  rollDie,
  withAdvantage,
  type Advantage,
  type RollResult,
} from "@core/lib/dice";
import { vibrate } from "@core/lib/haptics";
import { useLocalStorage } from "@core/lib/useLocalStorage";
import { addDie, addModifier, hasSingleD20, modifierOf } from "./pool";
import styles from "./Dice.module.css";

const ROLL_MS = 480;
const HISTORY_LIMIT = 30;
const MODES: Advantage[] = ["normal", "advantage", "disadvantage"];

interface Entry {
  at: number;
  formula: string;
  total: number;
  crit: RollResult["critical"];
}

export default function Dice() {
  const { t, i18n } = useTranslation("dice");
  const [formula, setFormula] = useLocalStorage<string>("dice:formula", "1d20");
  const [history, setHistory] = useLocalStorage<Entry[]>("dice:history", []);
  const [favorites, setFavorites] = useLocalStorage<string[]>(
    "dice:favorites",
    [],
  );
  const [mode, setMode] = useState<Advantage>("normal");
  const [custom, setCustom] = useState("7");
  const [result, setResult] = useState<RollResult | null>(null);
  const [flicker, setFlicker] = useState<
    { sides: number; value: number }[] | null
  >(null);
  const timers = useRef<{
    interval?: ReturnType<typeof setInterval>;
    timeout?: ReturnType<typeof setTimeout>;
  }>({});

  useEffect(() => {
    const ref = timers;
    return () => {
      clearInterval(ref.current.interval);
      clearTimeout(ref.current.timeout);
    };
  }, []);

  const parsed = parseFormula(formula);
  const canAdvantage = hasSingleD20(formula);

  const doRoll = (text: string) => {
    const base = parseFormula(text);
    if (!base) return;
    const f = hasSingleD20(text) ? withAdvantage(base, mode) : base;
    const r = roll(f);
    clearInterval(timers.current.interval);
    clearTimeout(timers.current.timeout);

    // Dados "dando vueltas" un momento antes del resultado
    const shown = f.terms
      .flatMap((term) =>
        Array.from({ length: Math.min(term.count, 12) }, () => term.sides),
      )
      .slice(0, 16);
    const spin = () =>
      setFlicker(shown.map((sides) => ({ sides, value: rollDie(sides) })));
    spin();
    timers.current.interval = setInterval(spin, 70);
    vibrate(15);
    timers.current.timeout = setTimeout(() => {
      clearInterval(timers.current.interval);
      setFlicker(null);
      setResult(r);
      setHistory((h) =>
        [
          {
            at: Date.now(),
            formula: compactFormula(f),
            total: r.total,
            crit: r.critical,
          },
          ...h,
        ].slice(0, HISTORY_LIMIT),
      );
      vibrate(
        r.critical === "success"
          ? [40, 50, 40, 50, 160]
          : r.critical === "failure"
            ? [120]
            : 25,
      );
    }, ROLL_MS);
  };

  const modifier = modifierOf(formula);
  const time = (ms: number) =>
    new Date(ms).toLocaleTimeString(i18n.resolvedLanguage, {
      hour: "2-digit",
      minute: "2-digit",
    });
  const customSides = Math.floor(Number(custom));
  const customOk = customSides >= 2 && customSides <= 1000;
  const isFavorite = parsed
    ? favorites.includes(compactFormula(parsed))
    : false;

  return (
    <div className={styles.tool}>
      <div className={styles.main}>
        {/* Resultado */}
        <div
          className={`${styles.result} ${result?.critical === "success" ? styles.critHit : ""} ${result?.critical === "failure" ? styles.critMiss : ""}`}
          aria-live="polite"
        >
          {flicker ? (
            <>
              <span className={styles.totalLabel}>{t("rolling")}</span>
              <div className={styles.chips}>
                {flicker.map((d, i) => (
                  <span key={i} className={`${styles.chip} ${styles.spinning}`}>
                    {d.value}
                  </span>
                ))}
              </div>
            </>
          ) : result ? (
            <>
              <span className={styles.totalLabel}>{formatShort(result)}</span>
              <strong
                key={result.total + "-" + history[0]?.at}
                className={styles.total}
              >
                {result.total}
              </strong>
              {result.critical && (
                <span className={styles.critText}>
                  {t(`crit.${result.critical}`)}
                </span>
              )}
              <div className={styles.chips}>
                {result.terms.map((term, ti) =>
                  term.rolls.map((v, i) => (
                    <span
                      key={`${ti}-${i}`}
                      className={`${styles.chip} ${term.kept[i] ? "" : styles.dropped} ${term.term.sign < 0 ? styles.negative : ""}`}
                      title={`d${term.term.sides}`}
                    >
                      {v}
                      <small>d{term.term.sides}</small>
                    </span>
                  )),
                )}
                {result.formula.modifier !== 0 && (
                  <span className={`${styles.chip} ${styles.mod}`}>
                    {result.formula.modifier > 0
                      ? `+${result.formula.modifier}`
                      : `−${Math.abs(result.formula.modifier)}`}
                  </span>
                )}
              </div>
            </>
          ) : (
            <span className={styles.totalLabel}>{t("total")}</span>
          )}
        </div>

        {/* Fórmula */}
        <div className={styles.formulaRow}>
          <input
            className={styles.formula}
            value={formula}
            aria-label={t("formula.label")}
            placeholder={t("formula.placeholder")}
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            onChange={(e) => setFormula(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && doRoll(formula)}
          />
          <button
            className={styles.iconBtn}
            aria-label={t("formula.clear")}
            onClick={() => setFormula("")}
          >
            ✕
          </button>
          <button
            className={`${styles.iconBtn} ${isFavorite ? styles.starOn : ""}`}
            aria-label={t("favorites.save")}
            aria-pressed={isFavorite}
            disabled={!parsed}
            onClick={() =>
              parsed &&
              !isFavorite &&
              setFavorites([compactFormula(parsed), ...favorites].slice(0, 12))
            }
          >
            ★
          </button>
        </div>
        {formula.trim() !== "" && !parsed ? (
          <p className={styles.error}>{t("formula.invalid")}</p>
        ) : (
          <p className={styles.help}>{t("formula.help")}</p>
        )}

        {/* Dados */}
        <div
          className={styles.diceGrid}
          role="group"
          aria-label={t("dice.label")}
        >
          {STANDARD_DICE.map((sides) => (
            <button
              key={sides}
              className={styles.die}
              data-sides={sides}
              aria-label={t("dice.add", { n: sides })}
              onClick={() => setFormula(addDie(formula, sides))}
            >
              d{sides}
            </button>
          ))}
          <div className={styles.customDie}>
            <span>d</span>
            <input
              value={custom}
              inputMode="numeric"
              aria-label={t("dice.custom")}
              onChange={(e) =>
                setCustom(e.target.value.replace(/\D/g, "").slice(0, 4))
              }
            />
            <button
              aria-label={t("dice.customAdd")}
              disabled={!customOk}
              onClick={() => setFormula(addDie(formula, customSides))}
            >
              +
            </button>
          </div>
        </div>

        <div className={styles.controls}>
          <div className={styles.stepper}>
            <span>{t("modifier.label")}</span>
            <button
              aria-label={t("modifier.less")}
              onClick={() => setFormula(addModifier(formula, -1))}
            >
              −
            </button>
            <strong>
              {modifier > 0
                ? `+${modifier}`
                : modifier < 0
                  ? `−${Math.abs(modifier)}`
                  : "0"}
            </strong>
            <button
              aria-label={t("modifier.more")}
              onClick={() => setFormula(addModifier(formula, 1))}
            >
              +
            </button>
          </div>
          <div
            className={`${styles.segmented} ${canAdvantage ? "" : styles.disabled}`}
            role="group"
            aria-label={t("advantage.label")}
          >
            {MODES.map((m) => (
              <button
                key={m}
                aria-pressed={mode === m}
                disabled={!canAdvantage}
                onClick={() => setMode(m)}
              >
                {t(`advantage.${m}`)}
              </button>
            ))}
          </div>
        </div>

        <button
          className={styles.roll}
          disabled={!parsed || flicker !== null}
          onClick={() => doRoll(formula)}
        >
          🎲 {t("roll")}
        </button>

        {/* Favoritas */}
      </div>

      <div className={styles.side}>
        <section className={styles.panel}>
          <h2 className={styles.panelTitle}>{t("favorites.title")}</h2>
          {favorites.length === 0 ? (
            <p className={styles.help}>{t("favorites.empty")}</p>
          ) : (
            <div className={styles.favs}>
              {favorites.map((f) => (
                <span key={f} className={styles.fav}>
                  <button
                    onClick={() => {
                      setFormula(f);
                      doRoll(f);
                    }}
                  >
                    {f}
                  </button>
                  <button
                    className={styles.favRemove}
                    aria-label={t("favorites.remove", { f })}
                    onClick={() =>
                      setFavorites(favorites.filter((x) => x !== f))
                    }
                  >
                    ✕
                  </button>
                </span>
              ))}
            </div>
          )}
        </section>

        {/* Historial */}
        <section className={styles.panel}>
          <div className={styles.panelHead}>
            <h2 className={styles.panelTitle}>{t("history.title")}</h2>
            {history.length > 0 && (
              <button className={styles.link} onClick={() => setHistory([])}>
                {t("history.clear")}
              </button>
            )}
          </div>
          {history.length === 0 ? (
            <p className={styles.help}>{t("history.empty")}</p>
          ) : (
            <ul className={styles.history}>
              {history.map((h) => (
                <li key={h.at}>
                  <button
                    aria-label={t("history.again", { f: h.formula })}
                    onClick={() => doRoll(h.formula)}
                  >
                    <span className={styles.histFormula}>{h.formula}</span>
                    <span className={styles.histTime}>{time(h.at)}</span>
                    <strong
                      className={
                        h.crit === "success"
                          ? styles.histHit
                          : h.crit === "failure"
                            ? styles.histMiss
                            : ""
                      }
                    >
                      {h.total}
                    </strong>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

/** "2d20kh1 + 3" para el encabezado del resultado. */
function formatShort(r: RollResult) {
  return compactFormula(r.formula).replace(/([+-])/g, " $1 ");
}
