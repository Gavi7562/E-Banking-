import { useEffect, useState } from "react";
import { apiFetch } from "../api/client.js";

export function useApiResource(path) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const payload = await apiFetch(path);
      setData(payload.results || payload);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [path]);

  return { data, loading, error, reload: load };
}
