import React from "react";
import ReactDOM from "react-dom/client";
import { FluentProvider } from "@fluentui/react-components";
import { petuLightTheme } from "./themes/petuTheme";
import { RouterProvider } from "@tanstack/react-router";
import { router } from "./app/router";
import { OnboardingProvider } from "./components/onboarding/OnboardingProvider";
import PrivacyNotice from "./components/PrivacyNotice";
import "./styles.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <FluentProvider theme={petuLightTheme}>
      <OnboardingProvider>
        <RouterProvider router={router} />
        <PrivacyNotice />
      </OnboardingProvider>
    </FluentProvider>
  </React.StrictMode>,
);
