import express from 'express'
import api from './api/index.js'
const app=express()
app.use(express.static('public'))
app.use((req,res,next)=>req.path.startsWith('/api/')?api(req,res,next):res.status(404).sendFile('404.html',{root:'public'}))
app.listen(process.env.PORT||3000,'127.0.0.1')
