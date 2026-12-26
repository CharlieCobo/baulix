import { useState, type CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import { d20Check, type Advantage, type RollResult } from "@core/lib/dice";
import { vibrate } from "@core/lib/haptics";
import {
  MANUAL_KINDS,
  SRD_ATTRIBUTION,
  addField,
  addSection,
  bonusOf,
  createField,
  derivedValue,
  exportSheet,
  formatBonus,
  modOf,
  moveField,
  moveSection,
  nextProficiency,
  removeField,
  removeSection,
  renameSection,
  updateField,
  type BarColor,
  type Field,
  type ManualKind,
  type Section,
  type Sheet,
} from "./logic";
import { NumInput } from "./NumInput";
import { useSheetsStore } from "./store";
import styles from "./CharacterSheets.module.css";

const BAR_COLORS: Record<BarColor, string> = {
  x: "var(--x)",
  o: "var(--o)",
  lime: "#b8e04a",
  gold: "#f7b538",
  violet: "#a35cf0",
};

export function SheetView({
  sheet,
  onBack,
}: {
  sheet: Sheet;
  onBack: () => void;
}) {
  const { t } = useTranslation("character-sheets");
  const replace = useSheetsStore((s) => s.replace);
  const remove = useSheetsStore((s) => s.remove);
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [check, setCheck] = useState<Check | null>(null);

  /** Tira 1d20 + bonificador y muestra el resultado abajo. */
  const rollCheck = (
    label: string,
    bonus: number,
    mode: Advantage = "normal",
  ) => {
    const result = d20Check(bonus, mode);
    setCheck({ label, bonus, mode, result, n: (check?.n ?? 0) + 1 });
    vibrate(
      result.critical === "success"
        ? [40, 50, 40, 50, 160]
        : result.critical === "failure"
          ? [120]
          : 20,
    );
  };

  const save = (next: Sheet) => replace(next);
  const setField = (section: Section, field: Field, patch: Partial<Field>) =>
    save(updateField(sheet, section.id, field.id, patch));

  const download = () => {
    const blob = new Blob([exportSheet(sheet)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${sheet.name.replace(/[^\p{L}\p{N}_-]+/gu, "-") || "personaje"}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className={styles.tool}>
      <button className={styles.backLink} onClick={onBack}>
        ← {t("sheet.back")}
      </button>

      <input
        className={styles.nameInput}
        value={sheet.name}
        aria-label={t("create.name")}
        onChange={(e) =>
          save({ ...sheet, name: e.target.value, updatedAt: Date.now() })
        }
      />

      <div className={styles.row}>
        <button
          className={editing ? styles.primary : styles.ghost}
          aria-pressed={editing}
          onClick={() => setEditing((v) => !v)}
        >
          {editing ? t("sheet.done") : t("sheet.edit")}
        </button>
        <button className={styles.ghost} onClick={download}>
          {t("sheet.export")}
        </button>
        <button
          className={`${styles.ghost} ${confirming ? styles.danger : ""}`}
          onClick={() => {
            if (!confirming) return setConfirming(true);
            remove(sheet.id);
            onBack();
          }}
          onBlur={() => setConfirming(false)}
        >
          {confirming ? t("sheet.confirmDelete") : t("sheet.delete")}
        </button>
      </div>

      <div className={styles.sections}>
        {sheet.sections.map((section, si) => (
          <section key={section.id} className={styles.section}>
            {editing ? (
              <div className={styles.editRow}>
                <input
                  className={styles.input}
                  value={section.title}
                  aria-label={t("sheet.sectionTitle")}
                  onChange={(e) =>
                    save(renameSection(sheet, section.id, e.target.value))
                  }
                />
                <Controls
                  first={si === 0}
                  last={si === sheet.sections.length - 1}
                  onUp={() => save(moveSection(sheet, section.id, -1))}
                  onDown={() => save(moveSection(sheet, section.id, 1))}
                  onRemove={() => save(removeSection(sheet, section.id))}
                  removeLabel={t("sheet.removeSection")}
                />
              </div>
            ) : (
              <h2 className={styles.sectionTitle}>{section.title}</h2>
            )}

            <div className={styles.fields}>
              {section.fields.map((field, fi) =>
                editing ? (
                  <div key={field.id} className={styles.editField}>
                    <div className={styles.editRow}>
                      <input
                        className={styles.input}
                        value={field.label}
                        aria-label={t("sheet.fieldLabel")}
                        onChange={(e) =>
                          setField(section, field, { label: e.target.value })
                        }
                      />
                      <Controls
                        first={fi === 0}
                        last={fi === section.fields.length - 1}
                        onUp={() =>
                          save(moveField(sheet, section.id, field.id, -1))
                        }
                        onDown={() =>
                          save(moveField(sheet, section.id, field.id, 1))
                        }
                        onRemove={() =>
                          save(removeField(sheet, section.id, field.id))
                        }
                        removeLabel={t("sheet.remove")}
                      />
                    </div>
                    {field.kind === "bar" && (
                      <label className={styles.inline}>
                        {t("sheet.max")}
                        <NumInput
                          className={styles.smallInput}
                          value={field.max}
                          onCommit={(max) => setField(section, field, { max })}
                        />
                      </label>
                    )}
                  </div>
                ) : (
                  <FieldView
                    key={field.id}
                    sheet={sheet}
                    field={field}
                    onChange={(patch) => setField(section, field, patch)}
                    onRoll={rollCheck}
                  />
                ),
              )}
              {section.fields.length === 0 && (
                <p className={styles.muted}>{t("sheet.emptySection")}</p>
              )}
            </div>

            {editing && (
              <AddField
                onAdd={(kind) =>
                  save(
                    addField(
                      sheet,
                      section.id,
                      createField(kind, t("sheet.newField")),
                    ),
                  )
                }
              />
            )}
          </section>
        ))}
      </div>

      {editing && (
        <button
          className={styles.ghost}
          onClick={() => save(addSection(sheet, t("sheet.newSection")))}
        >
          + {t("sheet.addSection")}
        </button>
      )}

      {check && (
        <RollToast
          check={check}
          onRoll={rollCheck}
          onClose={() => setCheck(null)}
        />
      )}

      {sheet.template === "5e" && (
        <details className={styles.license}>
          <summary>{t("sheet.license")}</summary>
          <p>{SRD_ATTRIBUTION}</p>
        </details>
      )}
    </div>
  );
}

interface Check {
  label: string;
  bonus: number;
  mode: Advantage;
  result: RollResult;
  /** Contador para reanimar el resultado en cada tirada */
  n: number;
}

type OnRoll = (label: string, bonus: number, mode?: Advantage) => void;

/** Bonificador que se puede tocar para tirar 1d20 + bonificador. */
function RollButton({
  label,
  bonus,
  onRoll,
  className,
  text,
}: {
  label: string;
  bonus: number;
  onRoll: OnRoll;
  className?: string;
  text?: string;
}) {
  const { t } = useTranslation("character-sheets");
  return (
    <button
      className={`${styles.rollBtn} ${className ?? ""}`}
      aria-label={t("roll.tap", { label, bonus: formatBonus(bonus) })}
      onClick={() => onRoll(label, bonus)}
    >
      {text ?? formatBonus(bonus)}
      <span className={styles.die} aria-hidden="true">
        🎲
      </span>
    </button>
  );
}

function RollToast({
  check,
  onRoll,
  onClose,
}: {
  check: Check;
  onRoll: OnRoll;
  onClose: () => void;
}) {
  const { t } = useTranslation("character-sheets");
  const { result } = check;
  const term = result.terms[0];
  return (
    <div
      className={`${styles.toast} ${result.critical ? styles[`toast_${result.critical}`] : ""}`}
      role="status"
      aria-live="polite"
    >
      <div className={styles.toastHead}>
        <span>{t("roll.title", { label: check.label })}</span>
        <button
          className={styles.toastClose}
          aria-label={t("roll.close")}
          onClick={onClose}
        >
          ✕
        </button>
      </div>
      <div className={styles.toastBody}>
        <strong key={check.n} className={styles.toastTotal}>
          {result.total}
        </strong>
        <span className={styles.toastDetail}>
          🎲{" "}
          {term?.rolls.map((v, i) => (
            <span key={i} className={term.kept[i] ? "" : styles.dropped}>
              {v}{" "}
            </span>
          ))}
          {formatBonus(check.bonus)}
          {result.critical && <em> · {t(`roll.${result.critical}`)}</em>}
        </span>
      </div>
      <div className={styles.toastModes}>
        {(["normal", "advantage", "disadvantage"] as const).map((m) => (
          <button
            key={m}
            aria-pressed={check.mode === m}
            onClick={() => onRoll(check.label, check.bonus, m)}
          >
            {m === check.mode ? `↻ ${t(`roll.${m}`)}` : t(`roll.${m}`)}
          </button>
        ))}
      </div>
    </div>
  );
}

function FieldView({
  sheet,
  field,
  onChange,
  onRoll,
}: {
  sheet: Sheet;
  field: Field;
  onChange: (patch: Partial<Field>) => void;
  onRoll: OnRoll;
}) {
  const { t } = useTranslation("character-sheets");

  switch (field.kind) {
    case "text":
      return (
        <label className={styles.field}>
          <span className={styles.fieldLabel}>{field.label}</span>
          <input
            className={styles.input}
            value={field.value}
            onChange={(e) => onChange({ value: e.target.value })}
          />
        </label>
      );
    case "longtext":
      return (
        <label className={`${styles.field} ${styles.wide}`}>
          <span className={styles.fieldLabel}>{field.label}</span>
          <textarea
            className={styles.textarea}
            value={field.value}
            rows={3}
            onChange={(e) => onChange({ value: e.target.value })}
          />
        </label>
      );
    case "number":
      return (
        <label className={styles.field}>
          <span className={styles.fieldLabel}>{field.label}</span>
          <NumInput
            className={styles.input}
            value={field.value}
            onCommit={(value) => onChange({ value })}
          />
        </label>
      );
    case "check":
      return (
        <label className={`${styles.field} ${styles.checkField}`}>
          <input
            type="checkbox"
            checked={field.value}
            onChange={(e) => onChange({ value: e.target.checked })}
          />
          <span>{field.label}</span>
        </label>
      );
    case "bar": {
      const pct = field.max > 0 ? (field.value / field.max) * 100 : 0;
      const step = (delta: number) => {
        onChange({ value: field.value + delta });
        vibrate(6);
      };
      return (
        <div
          className={`${styles.field} ${styles.wide}`}
          style={{ "--bar": BAR_COLORS[field.color] } as CSSProperties}
        >
          <div className={styles.barHead}>
            <span className={styles.fieldLabel}>{field.label}</span>
            <span className={styles.barValue}>
              <NumInput
                className={styles.smallInput}
                value={field.value}
                aria-label={field.label}
                onCommit={(value) => onChange({ value })}
              />
              <span className={styles.muted}>/ {field.max}</span>
            </span>
          </div>
          <div className={styles.barRow}>
            <button
              className={styles.step}
              aria-label={t("sheet.less")}
              disabled={field.value <= 0}
              onClick={() => step(-1)}
            >
              −
            </button>
            <div
              className={styles.bar}
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={field.max}
              aria-valuenow={field.value}
              aria-label={field.label}
            >
              <span style={{ width: `${pct}%` }} />
            </div>
            <button
              className={styles.step}
              aria-label={t("sheet.more")}
              disabled={field.value >= field.max}
              onClick={() => step(1)}
            >
              +
            </button>
          </div>
        </div>
      );
    }
    case "ability":
      return (
        <div className={styles.ability}>
          <span className={styles.abbr}>{t(`t5e.abbr.${field.ability}`)}</span>
          <NumInput
            className={styles.abilityInput}
            value={field.value}
            aria-label={field.label}
            onCommit={(value) => onChange({ value })}
          />
          <RollButton
            className={styles.mod}
            label={field.label}
            bonus={modOf(sheet, field.ability)}
            onRoll={onRoll}
          />
        </div>
      );
    case "save":
    case "skill":
      return (
        <div className={`${styles.field} ${styles.wide} ${styles.profRow}`}>
          <button
            className={styles.profDot}
            data-level={field.proficiency}
            aria-label={`${field.label}: ${t(`sheet.prof.${field.proficiency}`)}`}
            title={t("sheet.profHint")}
            onClick={() =>
              onChange({ proficiency: nextProficiency(field.proficiency) })
            }
          />
          <span className={styles.profLabel}>
            {field.label}
            {field.kind === "skill" && (
              <small> ({t(`t5e.abbr.${field.ability}`)})</small>
            )}
          </span>
          <RollButton
            className={styles.profBonus}
            label={field.label}
            bonus={bonusOf(sheet, field.ability, field.proficiency)}
            onRoll={onRoll}
          />
        </div>
      );
    case "derived": {
      const value = derivedValue(sheet, field.formula);
      return (
        <div className={`${styles.field} ${styles.derived}`}>
          <span className={styles.fieldLabel}>{field.label}</span>
          {field.formula === "initiative" ? (
            <RollButton
              className={styles.derivedRoll}
              label={field.label}
              bonus={value}
              onRoll={onRoll}
            />
          ) : (
            <strong>
              {field.formula === "passivePerception"
                ? value
                : formatBonus(value)}
            </strong>
          )}
        </div>
      );
    }
  }
}

function Controls(props: {
  first: boolean;
  last: boolean;
  onUp: () => void;
  onDown: () => void;
  onRemove: () => void;
  removeLabel: string;
}) {
  const { t } = useTranslation("character-sheets");
  return (
    <span className={styles.controls}>
      <button
        aria-label={t("sheet.moveUp")}
        disabled={props.first}
        onClick={props.onUp}
      >
        ↑
      </button>
      <button
        aria-label={t("sheet.moveDown")}
        disabled={props.last}
        onClick={props.onDown}
      >
        ↓
      </button>
      <button
        aria-label={props.removeLabel}
        className={styles.removeBtn}
        onClick={props.onRemove}
      >
        ✕
      </button>
    </span>
  );
}

function AddField({ onAdd }: { onAdd: (kind: ManualKind) => void }) {
  const { t } = useTranslation("character-sheets");
  const [kind, setKind] = useState<ManualKind>("text");
  return (
    <div className={styles.addRow}>
      <select
        className={styles.input}
        value={kind}
        aria-label={t("sheet.kind")}
        onChange={(e) => setKind(e.target.value as ManualKind)}
      >
        {MANUAL_KINDS.map((k) => (
          <option key={k} value={k}>
            {t(`sheet.kinds.${k}`)}
          </option>
        ))}
      </select>
      <button className={styles.ghost} onClick={() => onAdd(kind)}>
        + {t("sheet.addField")}
      </button>
    </div>
  );
}
