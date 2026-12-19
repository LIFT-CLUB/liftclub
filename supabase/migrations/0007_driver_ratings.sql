-- Driver Ratings and Reviews
-- Allows riders to rate and review drivers after completed rides

-- Create driver_ratings table
CREATE TABLE IF NOT EXISTS public.driver_ratings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  rider_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  ride_id UUID NOT NULL REFERENCES public.rides(id) ON DELETE CASCADE,
  booking_id UUID NOT NULL REFERENCES public.ride_requests(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  review TEXT CHECK (char_length(review) <= 500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(booking_id) -- One review per booking
);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_driver_ratings_driver_id ON public.driver_ratings(driver_id);
CREATE INDEX IF NOT EXISTS idx_driver_ratings_rider_id ON public.driver_ratings(rider_id);
CREATE INDEX IF NOT EXISTS idx_driver_ratings_ride_id ON public.driver_ratings(ride_id);

-- Enable RLS
ALTER TABLE public.driver_ratings ENABLE ROW LEVEL SECURITY;

-- Policies for driver_ratings
CREATE POLICY "Anyone can view ratings" ON public.driver_ratings
  FOR SELECT USING (true);

CREATE POLICY "Riders can insert their own ratings" ON public.driver_ratings
  FOR INSERT WITH CHECK (auth.uid() = rider_id);

CREATE POLICY "Riders can update their own ratings" ON public.driver_ratings
  FOR UPDATE USING (auth.uid() = rider_id);

-- Trigger to update updated_at
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER handle_driver_ratings_updated_at
  BEFORE UPDATE ON public.driver_ratings
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Function to get driver average rating
CREATE OR REPLACE FUNCTION public.get_driver_rating(driver_uuid UUID)
RETURNS TABLE (
  average_rating NUMERIC,
  total_reviews BIGINT,
  rating_distribution JSONB
) AS $$
DECLARE
  avg_rating NUMERIC;
  total BIGINT;
  dist JSONB;
BEGIN
  SELECT 
    COALESCE(AVG(rating)::NUMERIC(2,1), 0),
    COUNT(*)
  INTO avg_rating, total
  FROM public.driver_ratings
  WHERE driver_id = driver_uuid;

  SELECT jsonb_object_agg(rating, count)
  INTO dist
  FROM (
    SELECT rating, COUNT(*) as count
    FROM public.driver_ratings
    WHERE driver_id = driver_uuid
    GROUP BY rating
  ) sub;

  RETURN QUERY SELECT avg_rating, total, COALESCE(dist, '{}'::jsonb);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Add rating_summary column to profiles for quick access
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS rating_summary JSONB DEFAULT '{"average": 0, "count": 0}'::jsonb;

-- Function to update driver rating summary after insert/update/delete
CREATE OR REPLACE FUNCTION public.update_driver_rating_summary()
RETURNS TRIGGER AS $$
DECLARE
  driver_uuid UUID;
  avg_rating NUMERIC;
  total_count BIGINT;
BEGIN
  IF TG_OP = 'DELETE' THEN
    driver_uuid := OLD.driver_id;
  ELSE
    driver_uuid := NEW.driver_id;
  END IF;

  SELECT 
    COALESCE(AVG(rating)::NUMERIC(2,1), 0),
    COUNT(*)
  INTO avg_rating, total_count
  FROM public.driver_ratings
  WHERE driver_id = driver_uuid;

  UPDATE public.profiles
  SET rating_summary = jsonb_build_object('average', avg_rating, 'count', total_count)
  WHERE id = driver_uuid;

  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trigger_update_driver_rating_summary
  AFTER INSERT OR UPDATE OR DELETE ON public.driver_ratings
  FOR EACH ROW EXECUTE FUNCTION public.update_driver_rating_summary();

-- Add review response table for drivers to respond to reviews
CREATE TABLE IF NOT EXISTS public.rating_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rating_id UUID NOT NULL REFERENCES public.driver_ratings(id) ON DELETE CASCADE,
  driver_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  response TEXT NOT NULL CHECK (char_length(response) <= 300),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(rating_id) -- One response per rating
);

-- Enable RLS
ALTER TABLE public.rating_responses ENABLE ROW LEVEL SECURITY;

-- Policies for rating_responses
CREATE POLICY "Anyone can view responses" ON public.rating_responses
  FOR SELECT USING (true);

CREATE POLICY "Drivers can insert their own responses" ON public.rating_responses
  FOR INSERT WITH CHECK (auth.uid() = driver_id);

CREATE POLICY "Drivers can update their own responses" ON public.rating_responses
  FOR UPDATE USING (auth.uid() = driver_id);
