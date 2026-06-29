const https = require('https');

https.get('https://leetcode.com/problems/two-sum/', (res) => {
  let data = '';
  res.on('data', chunk => { data += chunk; });
  res.on('end', () => {
    const fs = require('fs');
    fs.writeFileSync('leetcode_twosum.html', data);
    console.log("Saved to leetcode_twosum.html. Length:", data.length);
  });
}).on('error', err => {
  console.log('Error: ' + err.message);
});
