import express from "express"
import dotenv from "dotenv"
import { sql } from "./config/db.js"
import adminRoutes from "./router.js"
import { v2 as cloudinary } from "cloudinary"
import redis from "redis"
import cors from "cors"

dotenv.config()
cloudinary.config({
    cloud_name: process.env.Cloud_Name!,
    api_key: process.env.Cloud_Api_Key!,
    api_secret: process.env.Cloud_Api_Secret!,
})

export const redisClient = redis.createClient({
    password: process.env.Redis_Password!,
    socket: {
        host: "oak-grass-plentiful-68841.db.redis.io",
        port: 13242,
        reconnectStrategy: (retries) => {
            if (retries > 10) {
                console.error("Redis: max retries reached")
                return new Error("Max retries exceeded")
            }
            return Math.min(retries * 200, 3000)
        },
    }

})

redisClient.on("error", (err) => console.error("Redis error:", err.message))
redisClient.on("reconnecting", () => console.log("Redis reconnecting..."))
redisClient.on("ready", () => console.log("Redis ready"))

redisClient
    .connect()
    .then(() => console.log("Connected to Redis"))
    .catch((err) => console.log("Error connecting to Redis", err))

const app = express()

app.use(cors())

app.use(express.json())

async function initDB() {
    try {
        await sql`
        CREATE TABLE IF NOT EXISTS albums(
            id SERIAL PRIMARY KEY,
            title VARCHAR(255) NOT NULL,
            description VARCHAR(255) NOT NULL,
            thumbnail VARCHAR(255) NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) 
        `
        await sql`
        CREATE TABLE IF NOT EXISTS songs(
            id SERIAL PRIMARY KEY,
            title VARCHAR(255) NOT NULL,
            description VARCHAR(255) NOT NULL,
            thumbnail VARCHAR(255),
            audio VARCHAR(255) NOT NULL,
            album_id INTEGER REFERENCES albums(id) ON DELETE SET NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) 
        `
        console.log("Database initialized successfully")
    } catch (error) {
        console.error("Error initializing database:", error)
    }
}

const PORT = process.env.PORT

app.use("/api/v1", adminRoutes)

initDB().then(() => {
    app.listen(PORT, () => {
        console.log(`Server is running on port ${PORT}`)
    })
})
