export function metricsView(data) {
  return [
    { label: "Executions", value: data.runs },
    { label: "Verified successes", value: data.verified },
    { label: "Average tokens", value: data.avg_tokens ?? "Unavailable" },
    {
      label: "Cost per verified success (USD)",
      value:
        data.cost_per_verified_success_micros == null
          ? "Unavailable"
          : data.cost_per_verified_success_micros / 1e6,
    },
  ];
}
