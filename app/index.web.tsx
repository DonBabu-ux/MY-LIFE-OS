// Web Crypto compatibility must be installed before App imports uuid users.
import "./src/security/installWebCrypto";
import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";

const container = document.getElementById("root");
if (container) {
  const root = createRoot(container);
  root.render(<App />);
}
