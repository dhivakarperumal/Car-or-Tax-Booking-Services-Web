export default function CustomSelect({ children, ...props }) {
  return <select {...props}>{children}</select>;
}
