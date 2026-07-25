import axios from "axios";

const tmdbApi = axios.create({
  baseURL: "https://api.themoviedb.org/3",
  timeout: 15000,
});

tmdbApi.interceptors.request.use((config) => {
  config.headers.Authorization = `Bearer ${process.env.TMDB_API_KEY}`;
  return config;
});

tmdbApi.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config || {};
    const retryableCodes = ["ECONNRESET", "ETIMEDOUT", "ECONNABORTED"];
    const shouldRetry =
      retryableCodes.includes(error.code) ||
      (error.response?.status >= 500 && error.response?.status < 600);

    config.__retryCount = config.__retryCount || 0;

    if (shouldRetry && config.__retryCount < 2) {
      config.__retryCount += 1;
      await new Promise((resolve) => setTimeout(resolve, config.__retryCount * 500));
      return tmdbApi(config);
    }

    return Promise.reject(error);
  }
);

export default tmdbApi;
