const express = require('express');
const session = require('express-session');
const passport = require('passport');
const bycrypt = require('bcrypt');
const cors = require('cors');

require('./passport');

const {users} = require('./services/database');
const { ensureAuthenticated } = require('./middlewares/auth');

const Product = require('./Product');

const app = express();

app.use(cors({
    credentials: true,
    origin: 'http://localhost:3001'
}));

app.use(express.json());
app.use(session({
  secret: 'my-session-secret',
  resave: false,
  saveUninitialized: false
}));

app.use(passport.initialize());
app.use(passport.session());


app.get('/', (req, res) => {
    res.json({ message: 'Server is running. Use POST /register to create a user.' });
});




app.get('/products', async (req, res) => {
    const products = await Product.find();
    res.json(products);
});


app.get('/products/:id', ensureAuthenticated, async (req, res) => {
    const product = await Product.findById(req.params.id);

    if (!product) {
        return res.status(404).json({ error: 'Not found' });
    }

    res.json(product);
});



app.post('/products', ensureAuthenticated, async (req, res) => {
    
    const { name, price, description, category, stock } = req.body;

    const product = await Product.create({
        name,
        price,
        description,
        category,
        stock
    });

    res.status(201).json(product);
});


app.delete('/products/:id', ensureAuthenticated, async (req, res) => {
    const product = await Product.findByIdAndDelete(req.params.id);

    if (!product) {
        return res.status(404).json({ error: 'Not found' });
    }

    res.status(204).send();
});



app.put('/products/:id', async (req, res) => {
    const product = await Product.findByIdAndUpdate(
        req.params.id,
        req.body,
        { new: true }
    );

    if (!product) {
        return res.status(404).json({ error: 'Not found' });
    }

    res.json(product);
});




  app.post('/register', async (req, res) => {
    const { name, email, password } = req.body;

    try {
        if (!name || !email || !password) {
            return res.status(422).json({ error: 'name, email, and password are required' });
        }

        const existingUser = await users.findOne({ email });

        if (existingUser) {
            return res.status(422).json({ error: 'Email already in use' });
        }

        const hashedPassword = await bycrypt.hash(password, 10);

        const newUser = await users.insert({
            name,
            email,
            password: hashedPassword
        });

        return res.status(201).json({
            id: newUser._id,
            name: newUser.name,
            email: newUser.email
        });

    } catch (error) {
        return res.status(500).json({ error: 'Something went wrong' });
    }
});


app.post('/login', async (req, res, next) => {
    passport.authenticate('local', (err, user, info) => {

        if (err) {
            return next(err);
        }

        if (!user) {
            return res.status(401).json({ error: info.message });
        }

        req.logIn(user, (err) => {

            if (err) {
                return next(err);
            }

            res.json({ message: 'Login successful', user });
        });

    })(req, res, next);
});


app.get('/auth/google', passport.authenticate('google', { 
    scope: ['profile', 'email']
}));


app.get('/auth/google/callback', passport.authenticate('google', { failureRedirect: false }),
(req, res) => {
    res.redirect('http://localhost:6000');
});


app.get('/logout', (req, res) => {
    req.logout((error) => {

        if (error) {
            return res.status(500).json({ error: 'Something went wrong' });
        }

        res.status(204).send();
    });
});


app.get('/me', ensureAuthenticated, (req, res) => {
    res.json({
        id: req.user._id,
        name: req.user.name,
        email: req.user.email
    });
});


app.use((req, res) => {
    res.status(404).json({ error: 'Route not found' });
});


app.listen(6000, () => {
    console.log('Server is running on port 6000');
});


                