export type TApiEnvelope<T> = {
  data: T;
  statusCode: number;
  message: string;
};
