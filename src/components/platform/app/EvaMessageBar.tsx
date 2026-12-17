import type { ComponentProps } from "react";
import { Icon } from "../Icon";
import { EvaInputTools } from "./EvaInputTools";

type Tools = Omit<ComponentProps<typeof EvaInputTools>, "children" | "disabled">;

type Props = {
  value: string;
  onChange: (text: string) => void;
  disabled: boolean;
} & (
  | { mode: "support"; attached: boolean; tools?: Tools }
  | { mode: "study"; placeholder: string; tools?: Tools }
);

export function EvaMessageBar(props: Props) {
  const { value, onChange, disabled, tools } = props;
  const study = props.mode === "study";
  const canSend = study ? value.trim().length >= 2 : !!value.trim() || props.attached;
  const input = (
    <input
      type="text"
      id={study ? "eva-message" : undefined}
      aria-label={study ? "Your question" : "Message EVA Support"}
      aria-describedby={!study && tools ? "eva-support-price" : undefined}
      placeholder={study ? props.placeholder : "Message EVA Support…"}
      enterKeyHint="send"
      autoComplete="off"
      maxLength={study ? 1000 : 2000}
      value={value}
      readOnly={disabled}
      onChange={(event) => onChange(event.target.value)}
    />
  );
  return (
    <div className="eva-message-bar">
      {tools ? (
        <EvaInputTools {...tools} disabled={disabled}>{input}</EvaInputTools>
      ) : input}
      <button
        type="submit"
        className="eva-message-send"
        aria-label={study ? "Send · 1 credit" : "Send message"}
        disabled={disabled || !canSend}
      >
        <Icon name="send" size={18} />
        {study && <span>1 credit</span>}
      </button>
    </div>
  );
}
