import { useEffect } from "react";

export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = title ? `${title} | FlowAgent` : "FlowAgent";
    return () => {
      document.title = "FlowAgent";
    };
  }, [title]);
}
