"use client";

import { useFieldError } from "@/components/forms/action-form";

export function WeightsError() {
  const error = useFieldError("weights");
  return error ? <p className="text-sm font-semibold text-danger">{error}</p> : null;
}
