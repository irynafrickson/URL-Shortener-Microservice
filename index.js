require('dotenv').config();
const express = require('express');
const cors = require('cors');
const app = express();
const isUrl = require('is-url');

// Basic Configuration
const port = process.env.PORT || 3000;

const { MongoClient } = require('mongodb');

// function to find URL in database
async function connectAndFindUrl(myUrl) {
  // connect to database
  const uri = process.env.MONGO_URI;
  const client = new MongoClient(uri);
  try {
    const database = client.db('test');
    const urls = database.collection('urls');
    // Queries for an original url
    const query = { original_url: myUrl };
    const urlFound = await urls.findOne(query);
    // return id if found, or null
    if (urlFound) {
      return urlFound._id;
    } else {
      return null;
    }
  } catch (error) {
    console.error('Error finding record by url:', error);  
  } finally {
    await client.close();
  }
};

// function to find URL by id (short url)
async function connectAndFindById(myId) {
  // connect to database
  const uri = process.env.MONGO_URI;
  const client = new MongoClient(uri);
  try {
    const database = client.db('test');
    const urls = database.collection('urls');
    // Queries for an original url
    const query = { _id: +myId };
    const urlFound = await urls.findOne(query);
    // return full url if found, or null
    if (urlFound) {
      return urlFound.original_url;
    } else {
      return null;
    }
  } catch (error) {
    console.error('Error finding record by id:', error);  
  } finally {
    await client.close();
  }
};

// function to insert new URL into database
async function connectAndAddNewUrl(myUrl) {
  // connect to database
  const uri = process.env.MONGO_URI;
  const client = new MongoClient(uri);
  try {
    const database = client.db('test');
    const urls = database.collection('urls');
    // get new _id
    const max_id = await urls.aggregate([
      { $group: { _id: null, maxId: { $max: '$_id' } } }
    ]).toArray();
    var new_id = max_id[0].maxId + 1;
    // insert url to db
    await urls.insertOne({_id: new_id, original_url: myUrl});
  } catch (error) {
    console.error('Error inserting a record:', error);
  } finally {
    await client.close();
    return new_id;
  }
};

// function to validate url
async function isValidUrl(url) {
  try {
    const validUrl = new URL(url);
    var host = await lookup(validUrl.hostname);
    return (validUrl && host);
  } catch {
    return null;
  }
};

// Middleware
app.use(cors());
app.use('/public', express.static(`${process.cwd()}/public`));
app.use(express.urlencoded({ extended: false })); // Express built-in parser
app.use(express.json());

// Routes
app.get('/', function(req, res) {
  res.sendFile(process.cwd() + '/views/index.html');
});

// Your first API endpoint
app.get('/api/hello', function(req, res) {
  res.json({ greeting: 'hello API' });
});

// Process POST
app.post('/api/shorturl', async function (req, res) {
  // get data from post
  var urlString = req.body.url;
  // check if valid url
  if (isValidUrl(urlString) && isUrl(urlString)) {
    // connect to db
    var shortUrl = await connectAndFindUrl(urlString);
    // if no _id insert new URL
    if (!shortUrl) {
      shortUrl = await connectAndAddNewUrl(urlString);
    }
    // respond with original and short url
    res.json({ original_url : urlString,  short_url : shortUrl});
  } else {
      return res.json({ error: 'invalid url' });
  }
}); 

// Redirect
app.get('/api/shorturl/:short_url', async function (req, res) {
  // get full URL
  const fullUrl = await connectAndFindById(req.params.short_url);
  if (fullUrl) {
    // if exists - redirect
    res.redirect(fullUrl);
  } else {
    return res.json({"error":"No short URL found for the given input"});
  }
});

app.listen(port, function() {
  console.log(`Listening on port ${port}`);
});
