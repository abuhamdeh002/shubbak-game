// A friend's link, /w/#43.52: chat apps show this page's picture, people go on to the front page with the two numbers.
{ const m = /^#([1-9]\d?\.[1-9]\d?)$/.exec(location.hash); location.replace("../" + (m ? "#w=" + m[1] : "")); }
