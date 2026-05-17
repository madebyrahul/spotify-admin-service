import type { Request } from "express";
import { TryCatch } from "./TryCatch.js";
import getBuffer from "./config/dataUri.js";
import { v2 as cloudinary } from "cloudinary"
import { sql } from "./config/db.js";
import { redisClient } from "./index.js";

interface AuthenticatedRequest extends Request {
    user?: {
        _id: string,
        role: string,
    }
}

export const addAlbum = TryCatch(async (req: AuthenticatedRequest, res) => {
    if (req.user?.role !== "admin") {
        return res.status(401).json({
            message: "you are not admin"
        })
    }

    const { title, description } = req.body
    const file = req.file
    if (!file) {
        return res.status(400).json({
            message: "No file to upload"
        })
    }

    const fileBuffer = getBuffer(file)
    if (!fileBuffer || !fileBuffer.content) {
        return res.status(500).json({
            message: "Failed to generate file buffer"
        })
    }

    const cloud = await cloudinary.uploader.upload(fileBuffer.content, {
        folder: "albums"
    })

    const result = await sql`
          INSERT INTO albums (title,description,thumbnail) VALUES (${title},${description},${cloud.secure_url}) RETURNING *
    `

    if(redisClient.isReady){
        await redisClient.del("albums")
        console.log("Cache invalidated for albums")
    }

    res.json({
        message: "Album added successfully",
        album: result[0]
    })

})

export const addSong = TryCatch(async (req: AuthenticatedRequest, res) => {
    if (req.user?.role !== "admin") {
        return res.status(401).json({
            message: "you are not admin"
        })
    }

    const { title, description, album } = req.body

    const isAlbum = await sql`
        SELECT * FROM albums WHERE id = ${album}
        `
    if (isAlbum.length === 0) {
        return res.status(404).json({
            message: "no album found with this id"
        })
    }

    const file = req.file

    if (!file) {
        return res.status(400).json({
            message: "No file to upload"
        })
    }

    const fileBuffer = getBuffer(file)
    if (!fileBuffer || !fileBuffer.content) {
        return res.status(500).json({
            message: "Failed to generate file buffer"
        })
    }

    const cloud = await cloudinary.uploader.upload(fileBuffer.content, {
        folder: "songs",
        resource_type: "video",
    })

    const result = await sql`
        INSERT INTO songs (title, description, audio, album_id) VALUES
        (${title}, ${description}, ${cloud.secure_url}, ${album}) RETURNING *
    `

    if(redisClient.isReady){
        await redisClient.del("songs")
        console.log("Cache invalidated for songs")
    }

    res.json({
        message: "Song added successfully",
        song: result[0]
    })
})

export const addThumbnail = TryCatch(async (req: AuthenticatedRequest, res) => {
    if (req.user?.role !== "admin") {
        return res.status(401).json({
            message: "you are not admin"
        })
    }

    const song = await sql`SELECT * FROM songs WHERE id = ${req.params.id}`

    if (song.length === 0) {
        return res.status(404).json({
            message: "no song found with this id"
        })
    }

    const file = req.file

    if (!file) {
        return res.status(400).json({
            message: "No file to upload"
        })
    }

    const fileBuffer = getBuffer(file)
    if (!fileBuffer || !fileBuffer.content) {
        return res.status(500).json({
            message: "Failed to generate file buffer"
        })
    }

    const cloud = await cloudinary.uploader.upload(fileBuffer.content)
    const result = await sql`
          UPDATE songs SET thumbnail = ${cloud.secure_url}  WHERE id = ${req.params.id} RETURNING *
    `

    if(redisClient.isReady){
        await redisClient.del("songs")
        console.log("Cache invalidated for songs")
    }

    res.json({
        message: "Thumbnail added successfully",
        song: result[0]
    })

})

export const deleteAlbum = TryCatch(async(req: AuthenticatedRequest, res) =>{
    if (req.user?.role !== "admin") {
        return res.status(401).json({
            message: "you are not admin"
        })
    }

    const {id} =  req.params

    const isAlbum = await sql`
        SELECT * FROM albums WHERE id = ${id}
        `
    if (isAlbum.length === 0) {
        return res.status(404).json({
            message: "no album found with this id"
        })
    }

    await sql` DELETE FROM songs WHERE album_id = ${id} `

    await sql` DELETE FROM albums WHERE id = ${id} `

    if(redisClient.isReady){
        await redisClient.del("songs")
        console.log("Cache invalidated for songs")
    }

    if(redisClient.isReady){
        await redisClient.del("albums")
        console.log("Cache invalidated for albums")
    }

    res.json({
        message: "Album deleted successfully"
    })

})

export const deleteSong = TryCatch(async(req: AuthenticatedRequest, res) => {
    if (req.user?.role !== "admin") {
        return res.status(401).json({
            message: "you are not admin"
        })
    }

    const {id} =  req.params

    const isSong = await sql`
        SELECT * FROM songs WHERE id = ${id}
        `
    if (isSong.length === 0) {
        return res.status(404).json({
            message: "no song found with this id"
        })
    }

    await sql` DELETE FROM songs WHERE id = ${id}`

    if(redisClient.isReady){
        await redisClient.del("songs")
        console.log("Cache invalidated for songs")
    }

    res.json({
        message: "Song deleted successfully",
    })

})

