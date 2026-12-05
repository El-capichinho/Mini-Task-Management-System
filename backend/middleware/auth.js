const jwt = require("jsonwebtoken");

function requiredAuth(req,res,next){
    const header = req.headers.authorization||"";
    const [scheme,token] = header.trim().split(/\s+/);

    if (!token || scheme.toLowerCase() !== "bearer") {
        return res.status(401).json({error: "Login required"});
    }
    try{
        const payload = jwt.verify(token, process.env.JWT_SECRET);
        req.user = {id: payload.sub, email: payload.email};
        next();
    } catch (error) {
        return res.status(401).json({error: "Session expired. Please login again."});

    }
}

module.exports = requiredAuth;