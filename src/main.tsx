import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AuthProvider } from "./auth/AuthProvider";
import App from "./App";
import { FeedbackProvider } from "./ui/Feedback";
import "./styles.css";
import "./styles/tokens.css";
import "./styles/product.css";
import "./styles/components.css";
import "./styles/public.css";
import "./styles/experience.css";
import "./styles/workspace.css";
import "./styles/web-story.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <FeedbackProvider><AuthProvider>
      <App />
    </AuthProvider></FeedbackProvider>
  </StrictMode>,
);
