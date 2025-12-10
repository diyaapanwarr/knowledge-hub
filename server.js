require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const multer = require('multer');
const mongoose = require('mongoose');
const upload = multer();
const app = express();
app.use(cors());
app.use(bodyParser.json({limit:'5mb'}));
const PORT = process.env.PORT || 5002;
const useMemory = !process.env.MONGODB_URI;

let Doc;
if(!useMemory){
  const docSchema = new mongoose.Schema({title:String, content:String, tags:[String], createdAt:{type:Date,default:Date.now}});
  Doc = mongoose.model('Doc', docSchema);
  mongoose.connect(process.env.MONGODB_URI, {useNewUrlParser:true, useUnifiedTopology:true}).then(()=> console.log('MongoDB connected')).catch(err=>{console.error(err); process.exit(1)});
} else {
  console.log('Running with in-memory fallback (no MONGODB_URI)');
  const docs = [
    {id:'d1', title:'Operating Systems Notes', content:'Processes, threads, scheduling, context switch, deadlock detection...','tags':['os','systems']},
    {id:'d2', title:'Database Systems', content:'ACID properties, normalization, indexing, transactions, joins...','tags':['db','sql']}
  ];
  Doc = {
    async find(q){ return docs; },
    async create(obj){ docs.push(obj); return obj; },
    async findById(id){ return docs.find(d=> d.id===id || d._id===id); }
  };
}

// Routes
app.get('/api/docs', async (req,res)=>{
  const list = await Doc.find();
  res.json(list);
});

app.post('/api/docs', upload.single('file'), async (req,res)=>{
  // Accepts text uploads (multipart form with file) or JSON body {title, content, tags}
  if(req.headers['x-admin']!=='true') return res.status(403).json({error:'Admin only'});
  if(req.file){
    const content = req.file.buffer.toString('utf8');
    const title = req.body.title || ('Doc ' + (Math.random().toString(36).slice(2,6)));
    const doc = await Doc.create({title, content, tags: (req.body.tags? req.body.tags.split(',') : [])});
    return res.json(doc);
  } else {
    const {title, content, tags} = req.body;
    const doc = await Doc.create({title, content, tags: tags || []});
    res.json(doc);
  }
});

app.post('/api/summarize', async (req,res)=>{
  const {text} = req.body;
  if(!text) return res.status(400).json({error:'Missing text'});
  const words = text.split(/\s+/).slice(0,30).join(' ');
  res.json({summary: words + (text.split(/\s+/).length>30? '...':'')});
});

app.get('/api/docs/:id', async (req,res)=>{
  const d = await Doc.findById(req.params.id) || (await Doc.find()).find(x=> x.id===req.params.id || x._id===req.params.id);
  if(!d) return res.status(404).json({error:'Not found'});
  res.json(d);
});

// Serve frontend in prod
const path = require('path');
app.use(express.static(path.join(__dirname,'../frontend/dist')));
app.get('*', (req,res)=> res.sendFile(path.join(__dirname,'../frontend/dist/index.html')));

app.listen(PORT, ()=> console.log('Knowledge Hub backend running on', PORT));
