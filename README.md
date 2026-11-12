# Smart Inventory Management

A factory-independent inventory management workspace with MongoDB persistence, IoT/RFID support, analytics, marketplace product sharing, and Direct Connect between customers and manufacturers.

## Windows setup

1. Install Node.js and pnpm.
2. Open PowerShell in this folder.
3. Run `pnpm install`.
4. Run `pnpm start`.
5. When prompted, paste your MongoDB Atlas connection string.
6. Open `http://localhost:5173/`.

The launcher supplies the local ports automatically:
- Frontend: http://localhost:5173
- API: http://localhost:5000

No external authentication service is required for this local deployment. A local administrator profile is created automatically in MongoDB.

## MongoDB

Use a connection string beginning with `mongodb+srv://` or `mongodb://`. Do not commit your real connection string or database password.

## Optional environment file

Copy `.env.example` to `.env` if you prefer to keep configuration in a local file. The launcher still accepts the URI interactively so the secret does not need to be stored in the project.

## IoT

MQTT is optional. Device-token ingestion and the REST API are available without an MQTT broker.

## Direct Connect

Customers can browse manufacturer products, view photos/specifications, send enquiries with requested quantity and requirements, and manufacturers can reply from the Direct Connect inbox.
