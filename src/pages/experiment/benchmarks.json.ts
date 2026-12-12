import data from '../../data/bench-data.json'

export function GET() {
  return Response.json(data)
}
