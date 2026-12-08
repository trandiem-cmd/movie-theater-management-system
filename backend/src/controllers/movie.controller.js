
import pool from '../config/database.js';
import { fetchTMDBMovie } from '../utils/tmdb.js';

// Automatically calculate movie status using Helsinki local date.
const MOVIE_STATUS_SQL = `
  CASE
    WHEN release_date IS NULL
      THEN 'unknown'

    WHEN (NOW() AT TIME ZONE 'Europe/Helsinki')::date < release_date
      THEN 'coming_soon'

    WHEN end_date IS NOT NULL
      AND (NOW() AT TIME ZONE 'Europe/Helsinki')::date > end_date
      THEN 'ended'

    ELSE 'now_showing'
  END
`;

// GET /api/movies

export async function getMovies(req, res) {
  try {
    const { status, language, genre } = req.query;

    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 10);

    if (
      !Number.isSafeInteger(page) ||
      page < 1 ||
      !Number.isSafeInteger(limit) ||
      limit < 1
    ) {
      return res.status(400).json({
        success: false,
        message: 'Invalid pagination parameters',
      });
    }

    const allowedStatuses = [
      'coming_soon',
      'now_showing',
      'ended',
      'unknown',
    ];

    if (status && !allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid movie status',
      });
    }

    let query = `
      SELECT
        movies.*,
        (${MOVIE_STATUS_SQL}) AS computed_status
      FROM movies
      WHERE 1=1
    `;

    const values = [];

    if (status) {
      values.push(status);
      query += ` AND (${MOVIE_STATUS_SQL}) = $${values.length}`;
    }

    if (language) {
      values.push(`%${language.trim()}%`);
      query += ` AND language ILIKE $${values.length}`;
    }

    if (genre) {
      values.push(genre);
      query += ` AND $${values.length} = ANY(genre)`;
    }

    const countQuery = `
      SELECT COUNT(*)
      FROM movies
      WHERE 1=1
      ${status ? `AND (${MOVIE_STATUS_SQL}) = $1` : ''}
      ${language ? `AND language ILIKE $${status ? 2 : 1}` : ''}
      ${genre ? `AND $${(status ? 1 : 0) + (language ? 1 : 0) + 1} = ANY(genre)` : ''}
    `;

    const countResult = await pool.query(countQuery, values);

    const totalItems = Number(countResult.rows[0].count);
    const totalPages = Math.ceil(totalItems / limit);

    const allowedSortFields = {
      title: 'title',
      releaseDate: 'release_date',
      duration: 'duration',
    };

    const sortField =
      allowedSortFields[req.query.sortBy] || 'movie_id';

    const sortOrder =
      req.query.order?.toLowerCase() === 'desc'
        ? 'DESC'
        : 'ASC';

    query += ` ORDER BY ${sortField} ${sortOrder}`;

    values.push(limit);
    query += ` LIMIT $${values.length}`;

    values.push((page - 1) * limit);
    query += ` OFFSET $${values.length}`;

    const result = await pool.query(query, values);

    return res.json({
      success: true,
      data: {
        items: result.rows,
        pagination: {
          page,
          limit,
          totalItems,
          totalPages,
        },
      },
    });
  } catch (error) {
    console.error('Error fetching movies:', error);

    return res.status(500).json({
      success: false,
      message: 'Failed to fetch movies',
    });
  }
}

// GET /api/movies/:id

export async function getMovie(req, res) {
  try {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        message: 'Invalid movie ID',
      });
    }

    const result = await pool.query(
      `
        SELECT
          movies.*,
          (${MOVIE_STATUS_SQL}) AS computed_status
        FROM movies
        WHERE movie_id = $1
      `,
      [id]
    );

    const movie = result.rows[0];

    if (!movie) {
      return res.status(404).json({
        message: 'Movie not found',
      });
    }

    let cast = [];
    let writers = [];
    let productionCompany = null;
    let backdropUrl = null;

    if (movie.tmdb_id) {
      try {
        const tmdbMovie = await fetchTMDBMovie(movie.tmdb_id);

        backdropUrl = tmdbMovie.backdrop_path
          ? `https://image.tmdb.org/t/p/w1280${tmdbMovie.backdrop_path}`
          : null;

        cast = (tmdbMovie.credits?.cast || [])
          .slice(0, 10)
          .map((actor) => ({
            name: actor.name,
            character: actor.character || null,
            profile: actor.profile_path
              ? `https://image.tmdb.org/t/p/w185${actor.profile_path}`
              : null,
          }));

        writers = [
          ...new Set(
            (tmdbMovie.credits?.crew || [])
              .filter((person) =>
                ['Writer', 'Screenplay', 'Story'].includes(person.job)
              )
              .map((person) => person.name)
          ),
        ];

        productionCompany =
          tmdbMovie.production_companies?.[0]?.name || null;
      } catch (error) {
        console.error(
          'Failed to fetch TMDB details:',
          error.message
        );
      }
    }

    return res.json({
      ...movie,
      cast,
      writers,
      productionCompany,
      backdrop_url: backdropUrl,
    });
  } catch (error) {
    console.error('Error fetching movie:', error);

    return res.status(500).json({
      message: 'Failed to fetch movie',
    });
  }
}

// GET /api/movies/now-showing

export async function getNowShowing(req, res) {
  try {
    const result = await pool.query(`
      SELECT
        movies.*,
        (${MOVIE_STATUS_SQL}) AS computed_status
      FROM movies
      WHERE (${MOVIE_STATUS_SQL}) = 'now_showing'
      ORDER BY release_date DESC, movie_id
    `);

    return res.json(result.rows);
  } catch (error) {
    console.error('Error fetching now-showing movies:', error);

    return res.status(500).json({
      message: 'Failed to fetch now-showing movies',
    });
  }
}

// GET /api/movies/coming-soon

export async function getComingSoon(req, res) {
  try {
    const result = await pool.query(`
      SELECT
        movies.*,
        (${MOVIE_STATUS_SQL}) AS computed_status
      FROM movies
      WHERE (${MOVIE_STATUS_SQL}) = 'coming_soon'
      ORDER BY release_date ASC, movie_id
    `);

    return res.json(result.rows);
  } catch (error) {
    console.error('Error fetching coming-soon movies:', error);

    return res.status(500).json({
      message: 'Failed to fetch coming-soon movies',
    });
  }
}

// GET /api/movies/search?q=

export async function searchMovieController(req, res) {
  try {
    const { q, genre, language } = req.query;

    if (typeof q !== 'string' || !q.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Search keyword is required',
      });
    }

    let query = `
      SELECT
        movies.*,
        (${MOVIE_STATUS_SQL}) AS computed_status
      FROM movies
      WHERE title ILIKE $1
    `;

    const values = [`%${q.trim()}%`];

    if (genre) {
      values.push(genre);
      query += ` AND $${values.length} = ANY(genre)`;
    }

    if (language) {
      values.push(`%${language.trim()}%`);
      query += ` AND language ILIKE $${values.length}`;
    }

    query += ' ORDER BY title';

    const result = await pool.query(query, values);

    return res.json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    console.error('Error searching movies:', error);

    return res.status(500).json({
      success: false,
      message: 'Failed to search movies',
    });
  }
}
