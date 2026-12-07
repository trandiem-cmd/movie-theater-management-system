
import pool from "../config/database.js";
import { validateMovie } from "../validators/movie.validator.js";
// TMDB helpers used for admin movie search and movie details.
import { searchTMDBMovie, fetchTMDBMovie } from "../utils/tmdb.js";


// GET /api/admin/movies
export async function getAdminMovies(req, res) {
  try {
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
        message: "Invalid pagination parameters",
      });
    }

    const countResult = await pool.query(
      "SELECT COUNT(*) FROM movies"
    );

    const totalItems = Number(countResult.rows[0].count);
    const totalPages = Math.ceil(totalItems / limit);

    const result = await pool.query(
      `
        SELECT
          movies.*,
          CASE
            WHEN release_date IS NULL
              THEN 'unknown'

            WHEN (NOW() AT TIME ZONE 'Europe/Helsinki')::date < release_date
              THEN 'coming_soon'

            WHEN end_date IS NOT NULL
              AND (NOW() AT TIME ZONE 'Europe/Helsinki')::date > end_date
              THEN 'ended'

            ELSE 'now_showing'
          END AS computed_status
        FROM movies
        ORDER BY movie_id DESC
        LIMIT $1
        OFFSET $2
      `,
      [limit, (page - 1) * limit]
    );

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
    console.error("Error fetching admin movies:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch movies",
    });
  }
}


 // GET /api/admin/movies/tmdb/search?q=Avatar
 // Search TMDB by title so the admin can choose a movie to add.
 export async function searchAdminTMDBMovies(req, res) {
   try {
     const q = req.query.q;

     if (typeof q !== "string" || !q.trim()) {
       return res.status(400).json({
         success: false,
         message: "Movie title is required",
       });
     }

     const movies = await searchTMDBMovie(q.trim());

     return res.status(200).json({
       success: true,
       data: movies,
     });
   } catch (error) {
     console.error("TMDB search error:", error);

     return res.status(502).json({
       success: false,
       message: "Failed to search TMDB movies",
     });
   }
 }

 // GET /api/admin/movies/tmdb/:tmdbId
 // Fetch full TMDB details to automatically fill the Add Movie form.
 export async function getAdminTMDBMovieDetails(req, res) {
   try {
     const tmdbId = Number(req.params.tmdbId);

     if (!Number.isSafeInteger(tmdbId) || tmdbId <= 0) {
       return res.status(400).json({
         success: false,
         message: "Invalid TMDB movie ID",
       });
     }

     const movie = await fetchTMDBMovie(tmdbId);

     return res.status(200).json({
       success: true,
       data: movie,
     });
   } catch (error) {
     console.error("TMDB movie details error:", error);

     return res.status(502).json({
       success: false,
       message: "Failed to fetch TMDB movie details",
     });
   }
 }


// POST /api/admin/movies
export async function createMovie(req, res) {
  const validation = validateMovie(req.body);

  if (validation.error) {
    return res.status(400).json({
      success: false,
      message: validation.error,
    });
  }

  try {
    const movie = validation.value;

    const result = await pool.query(
      `INSERT INTO movies (
        tmdb_id,
        title,
        description,
        duration,
        director,
        cast_members,
        language,
        age_rating,
        genre,
        subtitles,
        poster_url,
        trailer_url,
        release_date,
        end_date
      )
      VALUES (
        $1, $2, $3, $4, $5, $6, $7,
        $8, $9, $10, $11, $12, $13, $14
      )
      RETURNING *`,
      [
        movie.tmdb_id,
        movie.title,
        movie.description,
        movie.duration,
        movie.director,
        movie.cast_members,
        movie.language,
        movie.age_rating,
        movie.genre,
        movie.subtitles,
        movie.poster_url,
        movie.trailer_url,
        movie.release_date,
        movie.end_date,
      ]
    );

    return res.status(201).json({
      success: true,
      message: "Movie created successfully",
      data: result.rows[0],
    });
  } catch (error) {
    console.error("Admin: Error creating movie:", error);

    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "A movie with this TMDB ID already exists",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to create movie",
    });
  }
}

// PUT /api/admin/movies/:id
export async function updateMovie(req, res) {
  const id = Number(req.params.id);

  if (!Number.isSafeInteger(id) || id <= 0) {
    return res.status(400).json({
      success: false,
      message: "Invalid movie ID",
    });
  }

  const validation = validateMovie(req.body, { partial: true });

  if (validation.error) {
    return res.status(400).json({
      success: false,
      message: validation.error,
    });
  }

  const movie = validation.value;
  const client = await pool.connect();

  let transactionStarted = false;

  try {
    await client.query("BEGIN");
    transactionStarted = true;

    // Lock movie row to serialize date updates with showtime operations.
    const existingResult = await client.query(
      `SELECT movie_id, release_date, end_date
       FROM movies
       WHERE movie_id = $1
       FOR UPDATE`,
      [id]
    );

    if (existingResult.rows.length === 0) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return res.status(404).json({
        success: false,
        message: "Movie not found",
      });
    }

    const existingMovie = existingResult.rows[0];

    // Merge submitted dates with existing database values.
    const newReleaseDate = Object.hasOwn(movie, "release_date")
      ? movie.release_date
      : existingMovie.release_date;

    const newEndDate = Object.hasOwn(movie, "end_date")
      ? movie.end_date
      : existingMovie.end_date;

    // Validate the final date range after merging.
    if (
      newReleaseDate &&
      newEndDate &&
      newEndDate < newReleaseDate
    ) {
      await client.query("ROLLBACK");
      transactionStarted = false;

      return res.status(400).json({
        success: false,
        message: "End date cannot be earlier than release date",
      });
    }

    // Only check showtimes when one of the movie dates is being changed.
    if (
      Object.hasOwn(movie, "release_date") ||
      Object.hasOwn(movie, "end_date")
    ) {
      const affectedResult = await client.query(
        `SELECT
           showtime_id,
           start_time,
           end_time,
           status
         FROM showtimes
         WHERE movie_id = $1
           AND status = 'scheduled'
           AND (
             (
               $2::date IS NOT NULL
               AND start_time <
                 ($2::date::timestamp AT TIME ZONE 'Europe/Helsinki')
             )
             OR
             (
               $3::date IS NOT NULL
               AND end_time >=
                 (($3::date + 1)::timestamp AT TIME ZONE 'Europe/Helsinki')
             )
           )
         ORDER BY start_time`,
        [id, newReleaseDate, newEndDate]
      );

      if (affectedResult.rows.length > 0) {
        await client.query("ROLLBACK");
        transactionStarted = false;

        return res.status(409).json({
          success: false,
          message:
            "Cannot update movie dates because some scheduled showtimes would become invalid.",
          data: {
            affectedShowtimes: affectedResult.rows,
          },
        });
      }
    }

    // Build UPDATE dynamically from validated fields.
    const fields = Object.keys(movie);
    const values = Object.values(movie);

    const setClauses = fields.map(
      (field, index) => `${field} = $${index + 1}`
    );

    values.push(id);

    const result = await client.query(
      `UPDATE movies
       SET ${setClauses.join(", ")},
           updated_at = NOW()
       WHERE movie_id = $${values.length}
       RETURNING *`,
      values
    );

    await client.query("COMMIT");
    transactionStarted = false;

    return res.status(200).json({
      success: true,
      message: "Movie updated successfully",
      data: result.rows[0],
    });
  } catch (error) {
    if (transactionStarted) {
      await client.query("ROLLBACK");
    }

    console.error("Update movie error:", error);

    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "A movie with this TMDB ID already exists",
      });
    }

    if (error.code === "23514") {
      return res.status(400).json({
        success: false,
        message: "Invalid movie data",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to update movie",
    });
  } finally {
    client.release();
  }
}

// DELETE /api/admin/movies/:id
export async function deleteMovie(req, res) {
  const id = Number(req.params.id);

  if (!Number.isSafeInteger(id) || id <= 0) {
    return res.status(400).json({
      success: false,
      message: "Invalid movie ID",
    });
  }

  try {
    const result = await pool.query(
      `DELETE FROM movies
       WHERE movie_id = $1
       RETURNING movie_id, title`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Movie not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Movie deleted successfully",
      data: result.rows[0],
    });
  } catch (error) {
    console.error("Admin: Error deleting movie:", error);

    // PostgreSQL foreign-key violation
    if (error.code === "23503") {
      return res.status(409).json({
        success: false,
        message:
          "This movie cannot be deleted because it is referenced by existing showtimes or corporate bookings.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to delete movie",
    });
  }
}