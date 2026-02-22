import dynamoose from "dynamoose";
import dotenv from "dotenv";

dotenv.config();

const ddb = new dynamoose.aws.ddb.DynamoDB({
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
  region: process.env.AWS_REGION || "us-east-1",
});

dynamoose.aws.ddb.set(ddb);

export default dynamoose;
