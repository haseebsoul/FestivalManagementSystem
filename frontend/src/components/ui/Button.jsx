import { forwardRef } from "react";
import Icon from "./Icon";
import "./Button.css";

const Button = forwardRef(function Button({
  as: Component = "button",
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  block = false,
  icon = null,
  iconAfter = null,
  className = "",
  children,
  type = "button",
  ...props
}, ref) {
  const Tag = Component;
  return (
    <Tag
      ref={ref}
      type={Tag === "button" ? type : undefined}
      className={("fms-button fms-button--" + variant + " fms-button--" + size + (block ? " fms-button--block" : "") + " " + className).trim()}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <span className="fms-button__spinner" aria-hidden="true" /> : icon ? (typeof icon === "string" ? <Icon name={icon} /> : icon) : null}
      <span>{children}</span>
      {!loading && iconAfter ? (typeof iconAfter === "string" ? <Icon name={iconAfter} /> : iconAfter) : null}
    </Tag>
  );
});
export default Button;
