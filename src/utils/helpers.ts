export function getStatus(value: number) {
  if (value > 180) {
    return {
      text: "High",
      color: "#ef4444",
    };
  }

  if (value < 70) {
    return {
      text: "Low",
      color: "#f97316",
    };
  }

  return {
    text: "Normal",
    color: "#22c55e",
  };
}

export function formatDate(date: string) {
  return new Date(date).toLocaleString();
}