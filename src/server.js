'use strict';
const path    = require('path');
const express = require('express');
const app     = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'frontend')));

app.use('/proxy/api',    require('./routes/api'));
app.use('/proxy/relay',  require('./routes/relay'));
app.use('/proxy/ssl',    require('./routes/ssl'));
app.use('/proxy/config', require('./routes/config'));

app.get('/', (_req, res) =>
  res.sendFile(path.join(__dirname, 'frontend', 'index.html')));

module.exports = app;
