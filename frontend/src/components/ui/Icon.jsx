import "./Icon.css";

const paths = {
  arrow:"M5 12h14M13 6l6 6-6 6",
  "arrow-up-right":"M7 17 17 7M8 7h9v9",
  plus:"M12 5v14M5 12h14",
  calendar:"M8 2v4m8-4v4M3 9h18M5 4h14a2 2 0 0 1 2 2v14H3V6a2 2 0 0 1 2-2Z",
  check:"m5 12 4 4L19 6",
  clock:"M12 7v5l3 2m7-2a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z",
  close:"M6 6l12 12M18 6 6 18",
  filter:"M4 5h16M7 12h10m-7 7h4",
  github:"M9 19c-4.3 1.4-4.3-2.5-6-3m12 6v-3.9a3.4 3.4 0 0 0-.9-2.7c3-.3 6.1-1.5 6.1-6.7a5.2 5.2 0 0 0-1.4-3.6 4.8 4.8 0 0 0-.1-3.6S17.5 1.2 15 3a13.4 13.4 0 0 0-7 0C5.5 1.2 3.3 2.5 3.3 2.5a4.8 4.8 0 0 0-.1 3.6A5.2 5.2 0 0 0 1.8 9.7c0 5.2 3.1 6.4 6.1 6.7A3.4 3.4 0 0 0 7 19v3",
  lock:"M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3",
  unlock:"M5 10h14v11H5zM8 10V7a4 4 0 0 1 7.9-1",
  menu:"M3 6h18M3 12h18M3 18h18",
  search:"m20 20-4.4-4.4M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0Z",
  user:"M20 21a8 8 0 0 0-16 0m8-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z",
  users:"M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m6-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm10 10v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75",
  warning:"M12 3 2 21h20L12 3Zm0 7v4m0 3h.01",
  home:"m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-6v-7h-4v7H4a1 1 0 0 1-1-1V10Z",
  chart:"M4 19V5m0 14h17M8 15l3-4 3 2 5-7",
  calendarDays:"M8 2v4m8-4v4M3 9h18M5 4h14a2 2 0 0 1 2 2v14H3V6a2 2 0 0 1 2-2Zm2 9h2m4 0h2m-8 4h2m4 0h2",
  book:"M4 4.5A2.5 2.5 0 0 1 6.5 2H20v18H6.5A2.5 2.5 0 0 0 4 22V4.5Zm0 0V22",
  settings:"M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm0-6v3m0 14v3m10-10h-3M5 12H2m17.07-7.07-2.12 2.12M7.05 16.95l-2.12 2.12m14.14 0-2.12-2.12M7.05 7.05 4.93 4.93",
  creditCard:"M3 6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Zm0 4h18",
  calendarX:"M8 2v4m8-4v4M3 9h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm5 9 6 6m0-6-6 6",
  scale:"M12 3v18m-6 0h12M12 6 6 6m6 0 6 0M6 6l-3 7a3.5 3.5 0 0 0 6 0L6 6Zm12 0-3 7a3.5 3.5 0 0 0 6 0l-3-7Z",
  history:"M3 12a9 9 0 1 0 3-6.7M3 4v5h5m4-1v5l3 2",
  sun:"M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm0-15v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4m0-14.2-1.4 1.4M6.3 17.7l-1.4 1.4",
  building:"M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16m0 0h4v-9h-4M2 21h20M8 7h2m-2 4h2m-2 4h2m4-8h.01M12 11h.01M12 15h.01",
  mapPin:"M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11Zm0-8.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z",
  wallet:"M3 7a2 2 0 0 1 2-2h13a1 1 0 0 1 1 1v2m0 0H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2Zm-2 5h.01",
  ban:"M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm-6.4-2.6L18.4 5.6",
  alert:"M12 8v5m0 3.5h.01M10.3 3.9 2.6 17a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z",
  trendingUp:"m3 17 6-6 4 4 8-8m0 0h-5m5 0v5",
  fileText:"M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Zm0 0v6h6M9 13h6m-6 4h6",
  clipboard:"M9 4h6m-6 0a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2M9 4a2 2 0 0 1 6 0M9 12h6m-6 4h4",
  trophy:"M8 21h8m-4-4v4M7 4h10v6a5 5 0 0 1-10 0Zm0 2H4a3 3 0 0 0 3 4m10-4h3a3 3 0 0 1-3 4",
  award:"M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12Zm-3.5 1L7 22l5-3 5 3-1.5-6",
  gavel:"m13 13 8 8M11.5 6.5l6 6M9 4l7 7M6 7l7 7-2.5 2.5-7-7Zm-3 14h9",
  logout:"M10 17l5-5-5-5m5 5H3m9-9h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7"
};

export default function Icon({ name, size=18, strokeWidth=1.5, className="", ...props }) {
  return (
    <svg className={`fms-icon ${className}`} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" {...props}>
      <path d={paths[name] || paths.check}/>
    </svg>
  );
}