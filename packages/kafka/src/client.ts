import { Kafka } from "kafkajs";

const defaultBrokers = ["kafka:9092"];

const brokers = process.env.KAFKA_BROKERS
  ? process.env.KAFKA_BROKERS.split(",").map((broker) => broker.trim())
  : defaultBrokers;

export const createKafkaClient = (service: string) => {
  return new Kafka({
    clientId: service,
    brokers,
    retry: {
      initialRetryTime: 300,
      retries: 10,
    },
  });
};
