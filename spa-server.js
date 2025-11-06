// Simple SPA static server that serves index.html for unknown routes
const express = require('express');
const path = require('path');
const app = express();
const PORT = process.env.PORT || 3000;

const publicDir = path.join(__dirname);
app.use(express.static(publicDir, { extensions: ['html'] }));

// Fallback to index.html for SPA routes
app.get('*', function(req, res){
  res.sendFile(path.join(publicDir, 'index.html'));
});

app.listen(PORT, function(){
  console.log('SPA server running on http://localhost:' + PORT);
});
