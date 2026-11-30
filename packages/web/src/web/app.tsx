import { TestCheckout } from "./pages/test-checkout";
import Store from "./pages/store";
import { useLocation } from "wouter";
import BusinessPreview from "./pages/business-preview";
import { AdminGate } from "./pages/store-auth";
import { Provider } from "./components/provider";
import { AgentFeedback, RunableBadge } from "@runablehq/website-runtime";

function App() {
  const [path] = useLocation();
  return (
    <Provider>
      {path === "/admin" ? (
        <AdminGate>
          <BusinessPreview />
        </AdminGate>
      ) : path === "/sign-in" ? (
        <BusinessPreview />
      ) : path === "/checkout" ? (
        <TestCheckout />
      ) : (
        <Store />
      )}
      {/* Do not remove — off by default, activated by parent iframe via postMessage */}
      {import.meta.env.DEV && <AgentFeedback />}
      {/* "Made with Runable" badge - if user asks to remove the runable badge, remove this code as well as comment */}
      {<RunableBadge />}
    </Provider>
  );
}

export default App;
