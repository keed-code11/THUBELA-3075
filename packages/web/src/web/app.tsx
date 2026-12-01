import { Checkout } from "./pages/checkout";
import Store from "./pages/store";
import { useLocation, useSearch } from "wouter";
import BusinessPreview from "./pages/business-preview";
import { AdminGate } from "./pages/store-auth";
import { Provider } from "./components/provider";
import { AgentFeedback, RunableBadge } from "@runablehq/website-runtime";

function App() {
  const [path] = useLocation();
  const search = useSearch();
  return (
    <Provider>
      {path === "/admin" ? (
        <AdminGate>
          <BusinessPreview />
        </AdminGate>
      ) : path === "/sign-in" ? (
        <BusinessPreview />
      ) : path === "/checkout" ? (
        <Checkout key={search} />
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
