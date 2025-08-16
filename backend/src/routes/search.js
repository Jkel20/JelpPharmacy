import express from 'express';
import { Product } from '../models/index.js';
import { authenticate } from '../middleware/auth.js';
import axios from 'axios';

const router = express.Router();

// Search products in database
router.get('/products', authenticate, async (req, res) => {
  try {
    const { 
      query, 
      category, 
      minPrice, 
      maxPrice, 
      inStock, 
      page = 1, 
      limit = 20 
    } = req.query;

    // Build search filter
    const filter = {};
    
    if (query) {
      filter.$or = [
        { name: { $regex: query, $options: 'i' } },
        { description: { $regex: query, $options: 'i' } },
        { genericName: { $regex: query, $options: 'i' } },
        { manufacturer: { $regex: query, $options: 'i' } },
        { activeIngredients: { $regex: query, $options: 'i' } }
      ];
    }

    if (category) {
      filter.category = category;
    }

    if (minPrice || maxPrice) {
      filter.price = {};
      if (minPrice) filter.price.$gte = parseFloat(minPrice);
      if (maxPrice) filter.price.$lte = parseFloat(maxPrice);
    }

    if (inStock === 'true') {
      filter.quantity = { $gt: 0 };
    }

    // Execute search with pagination
    const options = {
      page: parseInt(page),
      limit: parseInt(limit),
      sort: { name: 1 },
      populate: 'supplier'
    };

    const results = await Product.paginate(filter, options);

    res.json({
      success: true,
      data: {
        products: results.docs,
        pagination: {
          currentPage: results.page,
          totalPages: results.totalPages,
          totalResults: results.totalDocs,
          hasNext: results.hasNextPage,
          hasPrev: results.hasPrevPage
        }
      }
    });

  } catch (error) {
    console.error('Database search error:', error);
    res.status(500).json({
      success: false,
      message: 'Database search failed',
      error: error.message
    });
  }
});

// Web search for medicines and supplements
router.get('/web', authenticate, async (req, res) => {
  try {
    const { query, type = 'all', includeImages = 'true' } = req.query;

    if (!query) {
      return res.status(400).json({
        success: false,
        message: 'Search query is required'
      });
    }

    // Mock web search results with enhanced image data
    const mockResults = generateMockWebResults(query, type, includeImages === 'true');

    res.json({
      success: true,
      data: {
        results: mockResults,
        source: 'web_search',
        query: query,
        type: type,
        hasImages: includeImages === 'true'
      }
    });

  } catch (error) {
    console.error('Web search error:', error);
    res.status(500).json({
      success: false,
      message: 'Web search failed',
      error: error.message
    });
  }
});

// Image search endpoint for drugs and supplements
router.get('/images', authenticate, async (req, res) => {
  try {
    const { query, limit = 10 } = req.query;

    if (!query) {
      return res.status(400).json({
        success: false,
        message: 'Search query is required'
      });
    }

    // Mock image search results (replace with real API like Unsplash, Pixabay, etc.)
    const imageResults = generateMockImageResults(query, parseInt(limit));

    res.json({
      success: true,
      data: {
        images: imageResults,
        query: query,
        total: imageResults.length
      }
    });

  } catch (error) {
    console.error('Image search error:', error);
    res.status(500).json({
      success: false,
      message: 'Image search failed',
      error: error.message
    });
  }
});

// Combined search (database + web)
router.get('/combined', authenticate, async (req, res) => {
  try {
    const { query, page = 1, limit = 10 } = req.query;

    if (!query) {
      return res.status(400).json({
        success: false,
        message: 'Search query is required'
      });
    }

    // Search database
    const dbFilter = {
      $or: [
        { name: { $regex: query, $options: 'i' } },
        { description: { $regex: query, $options: 'i' } },
        { genericName: { $regex: query, $options: 'i' } },
        { manufacturer: { $regex: query, $options: 'i' } }
      ]
    };

    const dbOptions = {
      page: parseInt(page),
      limit: parseInt(limit),
      sort: { name: 1 },
      populate: 'supplier'
    };

    const dbResults = await Product.paginate(dbFilter, dbOptions);

    // Get web results
    const webResults = generateMockWebResults(query, 'all');

    res.json({
      success: true,
      data: {
        database: {
          products: dbResults.docs,
          pagination: {
            currentPage: dbResults.page,
            totalPages: dbResults.totalPages,
            totalResults: dbResults.totalDocs
          }
        },
        web: {
          results: webResults.slice(0, 10), // Limit web results
          total: webResults.length
        },
        query: query
      }
    });

  } catch (error) {
    console.error('Combined search error:', error);
    res.status(500).json({
      success: false,
      message: 'Combined search failed',
      error: error.message
    });
  }
});

// Get search suggestions
router.get('/suggestions', authenticate, async (req, res) => {
  try {
    const { query } = req.query;

    if (!query || query.length < 2) {
      return res.json({
        success: true,
        data: {
          suggestions: []
        }
      });
    }

    // Get suggestions from database
    const suggestions = await Product.find(
      {
        $or: [
          { name: { $regex: `^${query}`, $options: 'i' } },
          { genericName: { $regex: `^${query}`, $options: 'i' } }
        ]
      },
      { name: 1, genericName: 1, category: 1 }
    ).limit(10);

    // Add common drug suggestions
    const commonSuggestions = getCommonDrugSuggestions(query);

    const allSuggestions = [
      ...suggestions.map(s => ({
        text: s.name,
        type: 'product',
        category: s.category,
        source: 'database'
      })),
      ...commonSuggestions
    ];

    res.json({
      success: true,
      data: {
        suggestions: allSuggestions.slice(0, 10)
      }
    });

  } catch (error) {
    console.error('Suggestions error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get suggestions',
      error: error.message
    });
  }
});

// Helper function to generate mock web search results with enhanced images
function generateMockWebResults(query, type, includeImages = true) {
  const medicines = [
    {
      id: 'web_1',
      name: 'Paracetamol 500mg',
      description: 'Pain reliever and fever reducer',
      manufacturer: 'Various',
      category: 'Analgesics',
      dosage: '500mg tablets',
      indication: 'Pain, fever',
      sideEffects: 'Rare when used as directed',
      source: 'FDA Database',
      url: 'https://www.fda.gov/drugs',
      images: includeImages ? [
        {
          url: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=400',
          thumbnail: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=150',
          alt: 'Paracetamol tablets',
          source: 'Medical Stock'
        },
        {
          url: 'https://images.unsplash.com/photo-1559757148-5c350d0d3c56?w=400',
          thumbnail: 'https://images.unsplash.com/photo-1559757148-5c350d0d3c56?w=150',
          alt: 'Pain relief medication',
          source: 'Pharmacy Images'
        }
      ] : [],
      primaryImage: includeImages ? 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=300' : null
    },
    {
      id: 'web_2',
      name: 'Amoxicillin 250mg',
      description: 'Antibiotic for bacterial infections',
      manufacturer: 'Various',
      category: 'Antibiotics',
      dosage: '250mg capsules',
      indication: 'Bacterial infections',
      sideEffects: 'Nausea, diarrhea, allergic reactions',
      source: 'NIH Database',
      url: 'https://www.nih.gov/drugs',
      images: includeImages ? [
        {
          url: 'https://images.unsplash.com/photo-1471864190281-a93a3070b6de?w=400',
          thumbnail: 'https://images.unsplash.com/photo-1471864190281-a93a3070b6de?w=150',
          alt: 'Antibiotic capsules',
          source: 'Medical Database'
        }
      ] : [],
      primaryImage: includeImages ? 'https://images.unsplash.com/photo-1471864190281-a93a3070b6de?w=300' : null
    },
    {
      id: 'web_5',
      name: 'Ibuprofen 400mg',
      description: 'Anti-inflammatory pain reliever',
      manufacturer: 'Various',
      category: 'NSAIDs',
      dosage: '400mg tablets',
      indication: 'Pain, inflammation, fever',
      sideEffects: 'Stomach upset, dizziness',
      source: 'FDA Database',
      url: 'https://www.fda.gov/drugs',
      images: includeImages ? [
        {
          url: 'https://images.unsplash.com/photo-1550572017-edd951aa8ca6?w=400',
          thumbnail: 'https://images.unsplash.com/photo-1550572017-edd951aa8ca6?w=150',
          alt: 'Ibuprofen tablets',
          source: 'Pharmaceutical Stock'
        }
      ] : [],
      primaryImage: includeImages ? 'https://images.unsplash.com/photo-1550572017-edd951aa8ca6?w=300' : null
    }
  ];

  const supplements = [
    {
      id: 'web_3',
      name: 'Vitamin D3 1000 IU',
      description: 'Essential vitamin for bone health',
      manufacturer: 'Various',
      category: 'Vitamins',
      dosage: '1000 IU tablets',
      indication: 'Vitamin D deficiency, bone health',
      sideEffects: 'Generally well tolerated',
      source: 'PubChem',
      url: 'https://pubchem.ncbi.nlm.nih.gov',
      images: includeImages ? [
        {
          url: 'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=400',
          thumbnail: 'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=150',
          alt: 'Vitamin D supplements',
          source: 'Supplement Images'
        },
        {
          url: 'https://images.unsplash.com/photo-1559181567-c3190ca9959b?w=400',
          thumbnail: 'https://images.unsplash.com/photo-1559181567-c3190ca9959b?w=150',
          alt: 'Vitamin bottles',
          source: 'Health Stock'
        }
      ] : [],
      primaryImage: includeImages ? 'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=300' : null
    },
    {
      id: 'web_4',
      name: 'Omega-3 Fish Oil',
      description: 'Essential fatty acids supplement',
      manufacturer: 'Various',
      category: 'Supplements',
      dosage: '1000mg capsules',
      indication: 'Heart health, inflammation',
      sideEffects: 'Fishy aftertaste, stomach upset',
      source: 'WebMD',
      url: 'https://www.webmd.com',
      images: includeImages ? [
        {
          url: 'https://images.unsplash.com/photo-1559181567-c3190ca9959b?w=400',
          thumbnail: 'https://images.unsplash.com/photo-1559181567-c3190ca9959b?w=150',
          alt: 'Fish oil capsules',
          source: 'Supplement Database'
        }
      ] : [],
      primaryImage: includeImages ? 'https://images.unsplash.com/photo-1559181567-c3190ca9959b?w=300' : null
    },
    {
      id: 'web_6',
      name: 'Multivitamin Complex',
      description: 'Complete daily vitamin supplement',
      manufacturer: 'Various',
      category: 'Vitamins',
      dosage: '1 tablet daily',
      indication: 'General health, nutrient deficiency',
      sideEffects: 'Rare, stomach upset if taken without food',
      source: 'Health Database',
      url: 'https://www.healthline.com',
      images: includeImages ? [
        {
          url: 'https://images.unsplash.com/photo-1550572017-edd951aa8ca6?w=400',
          thumbnail: 'https://images.unsplash.com/photo-1550572017-edd951aa8ca6?w=150',
          alt: 'Multivitamin tablets',
          source: 'Wellness Images'
        }
      ] : [],
      primaryImage: includeImages ? 'https://images.unsplash.com/photo-1550572017-edd951aa8ca6?w=300' : null
    }
  ];

  let results = [];
  
  if (type === 'all' || type === 'medicines') {
    results = results.concat(medicines.filter(item => 
      item.name.toLowerCase().includes(query.toLowerCase()) ||
      item.description.toLowerCase().includes(query.toLowerCase())
    ));
  }
  
  if (type === 'all' || type === 'supplements') {
    results = results.concat(supplements.filter(item => 
      item.name.toLowerCase().includes(query.toLowerCase()) ||
      item.description.toLowerCase().includes(query.toLowerCase())
    ));
  }

  return results;
}

// Helper function to generate mock image search results
function generateMockImageResults(query, limit = 10) {
  const imagePool = [
    {
      id: 'img_1',
      url: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=600',
      thumbnail: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=200',
      title: `${query} - Medical tablets`,
      description: 'High-quality pharmaceutical product image',
      source: 'Unsplash Medical',
      width: 600,
      height: 400,
      tags: ['medicine', 'tablets', 'pharmaceutical', 'healthcare']
    },
    {
      id: 'img_2',
      url: 'https://images.unsplash.com/photo-1471864190281-a93a3070b6de?w=600',
      thumbnail: 'https://images.unsplash.com/photo-1471864190281-a93a3070b6de?w=200',
      title: `${query} - Capsules and pills`,
      description: 'Various pharmaceutical capsules',
      source: 'Medical Stock Photos',
      width: 600,
      height: 400,
      tags: ['capsules', 'pills', 'medication', 'pharmacy']
    },
    {
      id: 'img_3',
      url: 'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=600',
      thumbnail: 'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=200',
      title: `${query} - Supplement bottles`,
      description: 'Vitamin and supplement containers',
      source: 'Health Images',
      width: 600,
      height: 400,
      tags: ['supplements', 'vitamins', 'bottles', 'health']
    },
    {
      id: 'img_4',
      url: 'https://images.unsplash.com/photo-1559181567-c3190ca9959b?w=600',
      thumbnail: 'https://images.unsplash.com/photo-1559181567-c3190ca9959b?w=200',
      title: `${query} - Health supplements`,
      description: 'Natural health supplement products',
      source: 'Wellness Database',
      width: 600,
      height: 400,
      tags: ['natural', 'supplements', 'wellness', 'organic']
    },
    {
      id: 'img_5',
      url: 'https://images.unsplash.com/photo-1550572017-edd951aa8ca6?w=600',
      thumbnail: 'https://images.unsplash.com/photo-1550572017-edd951aa8ca6?w=200',
      title: `${query} - Pharmaceutical products`,
      description: 'Professional pharmaceutical imagery',
      source: 'Pharma Stock',
      width: 600,
      height: 400,
      tags: ['pharmaceutical', 'professional', 'medical', 'clinical']
    }
  ];

  // Shuffle and limit results
  const shuffled = imagePool.sort(() => 0.5 - Math.random());
  return shuffled.slice(0, Math.min(limit, imagePool.length));
}

// Helper function for common drug suggestions
function getCommonDrugSuggestions(query) {
  const commonDrugs = [
    'Paracetamol', 'Ibuprofen', 'Aspirin', 'Amoxicillin', 'Metformin',
    'Lisinopril', 'Atorvastatin', 'Omeprazole', 'Amlodipine', 'Simvastatin',
    'Vitamin C', 'Vitamin D', 'Calcium', 'Iron', 'Multivitamin',
    'Omega-3', 'Probiotics', 'Magnesium', 'Zinc', 'B-Complex'
  ];

  return commonDrugs
    .filter(drug => drug.toLowerCase().includes(query.toLowerCase()))
    .slice(0, 5)
    .map(drug => ({
      text: drug,
      type: 'common',
      source: 'suggestions'
    }));
}

export default router;
